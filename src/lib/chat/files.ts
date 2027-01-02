import type { ChatMessage } from "@/types/chat";

/**
 * Where a shared file is downloaded from. Cloudinary refuses public links to PDF, Office and ZIP
 * files, so those come through our server, which also checks that the user is in the chat.
 * Photos and videos are public there and load directly, without the user's token.
 */
export function chatFileSource(file: Pick<ChatMessage, "id" | "fileUrl" | "fileResourceType">, apiBaseUrl: string): { url: string; withToken: boolean } {
  if (file.fileUrl && (file.fileResourceType === "image" || file.fileResourceType === "video")) {
    return { url: file.fileUrl, withToken: false };
  }
  return { url: `${apiBaseUrl}/chat/messages/${encodeURIComponent(file.id)}/download`, withToken: true };
}

/** A small square version of a photo, so the Media grid does not load every photo in full size. */
export const photoThumbnail = (url: string) => url.replace("/image/upload/", "/image/upload/c_fill,w_320,h_320,q_auto/");
