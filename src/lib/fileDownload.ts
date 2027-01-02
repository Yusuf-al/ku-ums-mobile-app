import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import { safeFileName } from "@/lib/announcements";
import { refreshAccessToken } from "@/lib/http";
import { getToken } from "@/lib/session";

// The key keeps its first name, so a folder chosen in an older version is still remembered.
const FOLDER_KEY = "announcement_download_folder";

export interface RemoteFile {
  /** Cache folder of this kind of file, e.g. "announcements" or "chat". */
  group: string;
  id: string;
  name: string;
  mimeType: string;
  /** In bytes, when known. A complete copy in the cache is then used again. */
  size?: number | null;
  url: string;
  /** Send the signed-in user's token. Only for our own server, never for another address. */
  withToken: boolean;
}

export type DownloadResult =
  /** Android: written straight into the folder the user chose once. */
  | { kind: "saved"; folder: string; open: () => Promise<void> }
  /** iOS: the system sheet, which has "Save to Files". */
  | { kind: "shared" }
  | { kind: "cancelled" };

async function fetchToCache(file: RemoteFile): Promise<File> {
  // One folder per file, so two files with the same name never overwrite each other.
  const folder = new Directory(Paths.cache, file.group, safeFileName(file.id));
  folder.create({ intermediates: true, idempotent: true });
  const target = new File(folder, safeFileName(file.name));
  // A download that stopped half way has another size and is fetched again
  if (file.size && target.exists && target.size === file.size) return target;

  const token = file.withToken ? getToken() : null;
  return File.downloadFileAsync(file.url, target, {
    idempotent: true,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

/** The error of a refused download carries the status code in its text. */
const hasStatus = (error: unknown, status: number) => error instanceof Error && new RegExp(`\\b${status}\\b`).test(error.message);

/** Downloads into the cache. If the token just expired, refreshes it once and retries. */
async function download(file: RemoteFile): Promise<File> {
  try {
    return await fetchToCache(file);
  } catch (error) {
    if (file.withToken && hasStatus(error, 401)) {
      if (!(await refreshAccessToken())) throw new Error("Your session has expired. Please sign in again.");
      return fetchToCache(file);
    }
    if (hasStatus(error, 403)) throw new Error("You don't have access to this file.");
    if (hasStatus(error, 404)) throw new Error("This file is no longer available.");
    throw new Error("The file could not be downloaded. Check your connection and try again.");
  }
}

/** "primary:Download/KU UMS" -> "KU UMS" */
export function folderLabel(uri: string): string {
  let decoded = uri;
  try {
    decoded = decodeURIComponent(uri);
  } catch {
    // keep the raw uri
  }
  const last = decoded.split(/[/:]/).filter(Boolean).pop();
  return last || "the chosen folder";
}

async function savedFolder(): Promise<Directory | null> {
  try {
    const uri = await SecureStore.getItemAsync(FOLDER_KEY);
    if (!uri) return null;
    const folder = new Directory(uri);
    return folder.exists ? folder : null;
  } catch {
    return null;
  }
}

export const forgetDownloadFolder = () => SecureStore.deleteItemAsync(FOLDER_KEY).catch(() => undefined);

async function pickFolder(): Promise<Directory | null> {
  try {
    const folder = await Directory.pickDirectoryAsync();
    await SecureStore.setItemAsync(FOLDER_KEY, folder.uri);
    return folder;
  } catch {
    return null; // the picker was closed
  }
}

const share = async (cached: File, file: RemoteFile) => {
  if (!(await Sharing.isAvailableAsync())) throw new Error("This device cannot open files from the app.");
  await Sharing.shareAsync(cached.uri, { mimeType: file.mimeType, dialogTitle: file.name });
};

/** Shows the file in the phone's own viewer. With no app for this type, the share sheet opens instead. */
async function preview(cached: File, file: RemoteFile): Promise<void> {
  const options = { mimeType: file.mimeType };
  if (await cached.canPreview(options).catch(() => false)) return cached.preview(options);
  return share(cached, file);
}

/**
 * createFile() already makes the (empty) file in the chosen folder, so copy() would refuse with
 * "Destination already exists" and leave a 0 B file. The bytes are written into it instead.
 */
async function copyInto(folder: Directory, cached: File, file: RemoteFile): Promise<void> {
  const destination = folder.createFile(safeFileName(file.name), file.mimeType || null);
  try {
    destination.write(await cached.bytes());
  } catch (error) {
    // Do not leave an empty file behind
    try {
      destination.delete();
    } catch {
      // nothing more to do
    }
    throw error;
  }
}

/** Downloads the file and shows it, without saving it in a folder. */
export async function openFile(file: RemoteFile): Promise<void> {
  await preview(await download(file), file);
}

/**
 * Android: saves the file directly into a folder the user picks the first time (remembered afterwards),
 * with no share sheet. iOS has no shared downloads folder, so it opens the system sheet ("Save to Files").
 */
export async function saveFile(file: RemoteFile, options: { askFolder?: boolean } = {}): Promise<DownloadResult> {
  const cached = await download(file);

  if (Platform.OS !== "android") {
    await share(cached, file);
    return { kind: "shared" };
  }

  let folder = options.askFolder ? null : await savedFolder();
  if (!folder) {
    folder = await pickFolder();
    if (!folder) return { kind: "cancelled" };
  }

  try {
    await copyInto(folder, cached, file);
  } catch {
    // Access to the remembered folder was lost (for example it was deleted): choose again once.
    await forgetDownloadFolder();
    const again = await pickFolder();
    if (!again) return { kind: "cancelled" };
    await copyInto(again, cached, file);
    folder = again;
  }

  return { kind: "saved", folder: folderLabel(folder.uri), open: () => preview(cached, file) };
}
