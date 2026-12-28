import { env } from "@/config/env";
import { getToken } from "@/lib/session";
import type { ChatAttachment } from "@/types/chat";
import { RULES, extOf, normalizePickedName, type PickedFile } from "./upload.rules";

export {
  CHAT_FILE_HINT,
  MAX_CHAT_FILE_SIZE,
  extOf,
  formatFileSize,
  getResourceType,
  normalizePickedName,
  validateChatFile,
  type PickedFile,
} from "./upload.rules";

export interface UploadHandle {
  promise: Promise<ChatAttachment>;
  cancel: () => void;
}

/** Multipart upload with progress (XMLHttpRequest: fetch has no upload progress in React Native). */
export function uploadChatAttachment(
  groupId: string,
  file: PickedFile,
  onProgress: (percent: number) => void
): UploadHandle {
  const xhr = new XMLHttpRequest();

  const promise = new Promise<ChatAttachment>((resolve, reject) => {
    const name = normalizePickedName(file);
    const rule = RULES[extOf(name)];
    if (!rule) return reject(new Error(`"${name}" is not a supported file type.`));

    xhr.open("POST", `${env.apiBaseUrl}/chat/groups/${groupId}/attachments`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Accept", "application/json");
    // Do NOT set Content-Type: React Native adds the multipart boundary.
    xhr.timeout = 120_000;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    xhr.ontimeout = () => reject(new Error("The upload took too long. Check your connection."));
    xhr.onabort = () => reject(Object.assign(new Error("Upload cancelled"), { name: "AbortError" }));
    xhr.onload = () => {
      let body: { success?: boolean; message?: string; data?: ChatAttachment } | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON error, such as a proxy 413 */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.data) return resolve(body.data);
      if (xhr.status === 413) return reject(new Error("File is too large. Maximum size is 15 MB"));
      reject(new Error(body?.message ?? `Upload failed (${xhr.status})`));
    };

    const form = new FormData();
    // The backend checks that the MIME type matches the extension, so send the
    // canonical type for the extension rather than whatever the picker reported.
    form.append("file", { uri: file.uri, name, type: rule.mimes[0] } as unknown as Blob);
    xhr.send(form);
  });

  return { promise, cancel: () => xhr.abort() };
}
