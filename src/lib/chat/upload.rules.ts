import type { ChatResourceType } from "@/types/chat";

export const MAX_CHAT_FILE_SIZE = 15 * 1024 * 1024; // 15 MB. Must match the backend.

export const RULES: Record<string, { resourceType: ChatResourceType; mimes: string[] }> = {
  png: { resourceType: "image", mimes: ["image/png"] },
  jpg: { resourceType: "image", mimes: ["image/jpeg"] },
  jpeg: { resourceType: "image", mimes: ["image/jpeg"] },
  webp: { resourceType: "image", mimes: ["image/webp"] },
  mp4: { resourceType: "video", mimes: ["video/mp4"] },
  mov: { resourceType: "video", mimes: ["video/quicktime"] },
  webm: { resourceType: "video", mimes: ["video/webm"] },
  pdf: { resourceType: "raw", mimes: ["application/pdf"] },
  doc: { resourceType: "raw", mimes: ["application/msword"] },
  docx: { resourceType: "raw", mimes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] },
  xls: { resourceType: "raw", mimes: ["application/vnd.ms-excel"] },
  xlsx: { resourceType: "raw", mimes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"] },
  zip: { resourceType: "raw", mimes: ["application/zip", "application/x-zip-compressed", "multipart/x-zip"] },
};

export const CHAT_FILE_HINT =
  "Images (PNG, JPG, WebP), videos (MP4, WebM, MOV), PDF, DOC/DOCX, XLS/XLSX, ZIP, up to 15 MB";

export const extOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A file picked on the device (from the photo library or document picker). */
export interface PickedFile {
  uri: string;
  name: string;
  /** May be missing for some pickers; the backend re-checks the size. */
  size?: number | null;
  mimeType?: string | null;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

/** Gallery items sometimes arrive as .heic or with no extension; fix the name from the MIME type. */
export function normalizePickedName(file: PickedFile): string {
  const ext = extOf(file.name);
  if (RULES[ext]) return file.name;
  const fixed = file.mimeType ? MIME_TO_EXT[file.mimeType.toLowerCase()] : undefined;
  if (!fixed) return file.name;
  const stem = ext ? file.name.slice(0, -(ext.length + 1)) : file.name;
  return `${stem || "photo"}.${fixed}`;
}

/** Returns an error message, or null when the file is acceptable. */
export function validateChatFile(file: PickedFile): string | null {
  const name = normalizePickedName(file);
  if (!RULES[extOf(name)]) return `"${name}" is not a supported file type.`;
  if (file.size === 0) return `"${name}" is empty.`;
  if (file.size && file.size > MAX_CHAT_FILE_SIZE) {
    return `"${name}" is ${formatFileSize(file.size)}. Maximum size is 15 MB.`;
  }
  return null;
}

export function getResourceType(name: string): ChatResourceType {
  return RULES[extOf(name)]?.resourceType ?? "raw";
}
