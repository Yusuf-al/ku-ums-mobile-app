import type { ChatAttachment, ChatMember, ChatMessage, ChatMessageType, MessagesPage } from "@/types/chat";
import { getResourceType, normalizePickedName, type PickedFile } from "./upload.rules";

/**
 * Messages the user has sent that the server has not confirmed yet. They are shown in the
 * chat at once, and leave this list when the saved message arrives. Pure functions: see hooks/chat.ts.
 */
export interface OutboxItem {
  message: ChatMessage;
  /** A picked file that still has to be uploaded. */
  file: PickedFile | null;
  /** Set once the file is uploaded, so a retry does not upload it again. */
  attachment: ChatAttachment | null;
}

/** A UUID (v4). It is also the id of the saved message, which makes a repeated send harmless. */
export function newMessageId(random: () => number = Math.random): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const n = Math.floor(random() * 16);
    return (c === "x" ? n : (n % 4) + 8).toString(16);
  });
}

export function messageType(resourceType?: string | null): ChatMessageType {
  if (!resourceType) return "TEXT";
  return resourceType === "image" ? "IMAGE" : "FILE";
}

export function createOutboxItem(input: {
  groupId: string;
  sender: ChatMember;
  content: string;
  replyTo: ChatMessage | null;
  file: PickedFile | null;
  id?: string;
  now?: Date;
}): OutboxItem {
  const { groupId, sender, content, replyTo, file } = input;
  const fileName = file ? normalizePickedName(file) : null;
  const resourceType = fileName ? getResourceType(fileName) : null;

  return {
    file,
    attachment: null,
    message: {
      id: input.id ?? newMessageId(),
      chatGroupId: groupId,
      senderId: sender.id,
      sender,
      content,
      type: messageType(resourceType),
      // The file on the phone, until the uploaded one takes over
      fileUrl: file?.uri ?? null,
      fileName,
      fileSize: file?.size ?? null,
      fileMimeType: file?.mimeType ?? null,
      fileResourceType: resourceType,
      replyToMessageId: replyTo?.id ?? null,
      replyTo: replyTo
        ? {
            id: replyTo.id,
            content: replyTo.content,
            senderId: replyTo.senderId,
            type: replyTo.type,
            fileName: replyTo.fileName,
            sender: replyTo.sender,
          }
        : null,
      createdAt: (input.now ?? new Date()).toISOString(),
      editedAt: null,
      deletedAt: null,
      readReceipts: [],
      local: { status: "sending", progress: file ? 0 : null },
    },
  };
}

/** Oldest first: the saved messages, then the ones still being sent. */
export function withOutbox(saved: ChatMessage[], outbox: OutboxItem[]): ChatMessage[] {
  if (!outbox.length) return saved;
  const known = new Set(saved.map((m) => m.id));
  const waiting = outbox.map((item) => item.message).filter((m) => !known.has(m.id));
  return waiting.length ? [...saved, ...waiting] : saved;
}

const same = (a: ChatMessage, b: ChatMessage) => a === b || JSON.stringify(a) === JSON.stringify(b);
const byTime = (a: ChatMessage, b: ChatMessage) => Date.parse(a.createdAt) - Date.parse(b.createdAt);

/**
 * Adds or replaces messages. `pages[0]` is the newest page, so new messages go there.
 * Returns the same array when nothing changed, so the list is not drawn again.
 */
export function mergeMessages(pages: MessagesPage[], incoming: ChatMessage[]): MessagesPage[] {
  const waiting = new Map(incoming.map((m) => [m.id, m]));
  let changed = false;

  const next = pages.map((page) => {
    let touched = false;
    const messages = page.messages.map((current) => {
      const update = waiting.get(current.id);
      if (!update) return current;
      waiting.delete(current.id);
      if (same(current, update)) return current;
      touched = true;
      return update;
    });
    if (!touched) return page;
    changed = true;
    return { ...page, messages };
  });

  const [first, ...rest] = next;
  if (first && waiting.size) {
    return [{ ...first, messages: [...first.messages, ...waiting.values()].sort(byTime) }, ...rest];
  }
  return changed ? next : pages;
}

/** True when messages between the loaded ones and this newest page are missing. */
export function hasGap(pages: MessagesPage[], newest: MessagesPage): boolean {
  if (!newest.hasMore || !pages.some((page) => page.messages.length)) return false;
  const known = new Set(pages.flatMap((page) => page.messages.map((m) => m.id)));
  return !newest.messages.some((m) => known.has(m.id));
}
