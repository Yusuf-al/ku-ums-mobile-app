import { requestData } from "@/lib/http";
import type {
  ChatAttachment,
  ChatGroup,
  ChatMember,
  ChatMessage,
  MessagesPage,
} from "@/types/chat";

type ReadReceiptRow = { messageId: string; memberId: string; seenAt: string };

export const chatApi = {
  /** `courseId` is the offered-course id (the registered course `id`). */
  getGroupByCourse: (courseId: string, signal?: AbortSignal) =>
    requestData<ChatGroup>(`/chat/groups/by-course/${courseId}`, { signal }),

  getMembers: (groupId: string, signal?: AbortSignal) =>
    requestData<ChatMember[]>(`/chat/groups/${groupId}/members`, { signal }),

  getMessages: (groupId: string, params: { cursor?: string; limit?: number }, signal?: AbortSignal) =>
    requestData<MessagesPage>(`/chat/groups/${groupId}/messages`, {
      query: { limit: params.limit, cursor: params.cursor },
      signal,
    }),

  createMessage: (
    groupId: string,
    payload: {
      content?: string;
      type?: "TEXT" | "IMAGE" | "FILE";
      replyToMessageId?: string | null;
      attachment?: ChatAttachment | null;
      clientId?: string;
    }
  ) => requestData<ChatMessage>(`/chat/groups/${groupId}/messages`, { method: "POST", body: payload }),

  editMessage: (messageId: string, content: string) =>
    requestData<ChatMessage>(`/chat/messages/${messageId}`, { method: "PATCH", body: { content } }),

  markRead: (groupId: string, messageIds: string[]) =>
    requestData<ReadReceiptRow[]>(`/chat/groups/${groupId}/messages/read`, {
      method: "POST",
      body: { messageIds },
    }),
};
