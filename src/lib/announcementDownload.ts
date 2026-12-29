import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import { env } from "@/config/env";
import { refreshAccessToken } from "@/lib/http";
import { getToken } from "@/lib/session";
import { safeFileName } from "@/lib/announcements";
import type { AnnouncementAttachment } from "@/types/announcement";

const FOLDER_KEY = "announcement_download_folder";

export type DownloadResult =
  /** Android: written straight into the folder the user chose once. */
  | { kind: "saved"; folder: string; open: () => Promise<void> }
  /** iOS (or no folder access): the system sheet, which has "Save to Files". */
  | { kind: "shared" }
  | { kind: "cancelled" };

const downloadUrl = (attachmentId: string) => `${env.apiBaseUrl}/announcement/attachments/${encodeURIComponent(attachmentId)}/download`;

async function fetchToCache(attachment: AnnouncementAttachment): Promise<File> {
  // One folder per attachment, so two files with the same name never overwrite each other.
  const folder = new Directory(Paths.cache, "announcements", safeFileName(attachment.id));
  folder.create({ intermediates: true, idempotent: true });
  const target = new File(folder, safeFileName(attachment.fileName));

  const token = getToken();
  return File.downloadFileAsync(downloadUrl(attachment.id), target, {
    idempotent: true,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

/** Downloads with the signed-in user's token; if it just expired, refreshes it once and retries. */
async function download(attachment: AnnouncementAttachment): Promise<File> {
  try {
    return await fetchToCache(attachment);
  } catch {
    if (!(await refreshAccessToken())) throw new Error("Your session has expired. Please sign in again.");
    return fetchToCache(attachment);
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

const share = async (file: File, attachment: AnnouncementAttachment) => {
  if (!(await Sharing.isAvailableAsync())) throw new Error("This device cannot open files from the app.");
  await Sharing.shareAsync(file.uri, { mimeType: attachment.fileMimeType, dialogTitle: attachment.fileName });
};

/**
 * createFile() already makes the (empty) file in the chosen folder, so copy() would refuse with
 * "Destination already exists" and leave a 0 B file. The bytes are written into it instead.
 */
async function copyInto(folder: Directory, cached: File, attachment: AnnouncementAttachment): Promise<void> {
  const destination = folder.createFile(safeFileName(attachment.fileName), attachment.fileMimeType || null);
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

/**
 * Android: saves the file directly into a folder the user picks the first time (remembered afterwards),
 * with no share sheet. iOS has no shared downloads folder, so it opens the system sheet ("Save to Files").
 */
export async function downloadAttachment(attachment: AnnouncementAttachment, options: { askFolder?: boolean } = {}): Promise<DownloadResult> {
  const cached = await download(attachment);

  if (Platform.OS !== "android") {
    await share(cached, attachment);
    return { kind: "shared" };
  }

  let folder = options.askFolder ? null : await savedFolder();
  if (!folder) {
    folder = await pickFolder();
    if (!folder) return { kind: "cancelled" };
  }

  try {
    await copyInto(folder, cached, attachment);
  } catch {
    // Access to the remembered folder was lost (for example it was deleted): choose again once.
    await forgetDownloadFolder();
    const again = await pickFolder();
    if (!again) return { kind: "cancelled" };
    await copyInto(again, cached, attachment);
    folder = again;
  }

  return { kind: "saved", folder: folderLabel(folder.uri), open: () => share(cached, attachment) };
}
