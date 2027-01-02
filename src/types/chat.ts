export type ChatRole = "ADMIN" | "MODERATOR" | "MEMBER";
export type ChatMemberStatus = "ACTIVE" | "REMOVED" | "LEFT" | "BANNED";
export type ChatMessagePolicy =
  | "ALL_MEMBERS"
  | "SPECIFIC_STUDENTS"
  | "ADMIN_AND_MODERATOR_ONLY"
  | "ADMIN_ONLY";
export type ChatMessageType = "TEXT" | "IMAGE" | "FILE";
export type ChatResourceType = "image" | "video" | "raw";

export interface ChatUser {
  id: string;
  name: string;
  profileImage?: string | null;
  role?: string;
}

/** A ChatGroupMember row joined with its user. */
export interface ChatMember {
  id: string;
  chatGroupId: string;
  userId: string;
  role: ChatRole;
  status: ChatMemberStatus;
  canSendMessage: boolean;
  user: ChatUser;
}

export interface ChatReadReceipt {
  messageId?: string;
  memberId: string;
  seenAt: string;
}

export interface ChatReplyPreview {
  id: string;
  content: string | null;
  /** ChatGroupMember.id of the parent's sender. */
  senderId: string;
  type: ChatMessageType;
  fileName?: string | null;
  sender?: { user?: { id: string; name: string } | null } | null;
}

/** Returned by POST /chat/groups/:groupId/attachments and sent with message:send. */
export interface ChatAttachment {
  fileUrl: string;
  filePublicId: string;
  fileName: string;
  fileMimeType: string;
  fileSize: number;
  fileResourceType: ChatResourceType;
}

/** Only on messages that are still on this phone. */
export interface LocalMessageState {
  status: "sending" | "failed";
  /** Upload percentage, or null when there is nothing to upload. */
  progress: number | null;
  error?: string;
}

export interface ChatMessage {
  id: string;
  chatGroupId: string;
  /** ChatGroupMember.id of the sender (not the user id). */
  senderId: string;
  content: string | null;
  type: ChatMessageType;
  fileUrl?: string | null;
  fileName?: string | null;
  filePublicId?: string | null;
  fileMimeType?: string | null;
  fileSize?: number | null;
  fileResourceType?: ChatResourceType | null;
  replyToMessageId: string | null;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  sender: ChatMember;
  replyTo: ChatReplyPreview | null;
  readReceipts: ChatReadReceipt[];
  local?: LocalMessageState;
}

export interface ChatGroup {
  id: string;
  name: string;
  offeredCourseId: string;
  isActive: boolean;
  policy: { messagePolicy: ChatMessagePolicy } | null;
  /** The signed-in user's own membership. */
  myMembership: ChatMember;
}

export interface MessagesPage {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export type ChatFileKind = "media" | "document";

/** One shared file, from GET /chat/groups/:groupId/files. `id` is the id of its message. */
export interface ChatFile {
  id: string;
  fileUrl: string;
  fileName: string | null;
  fileMimeType: string | null;
  fileSize: number | null;
  fileResourceType: ChatResourceType;
  createdAt: string;
  sender: { user: { id: string; name: string } };
}

export interface ChatFilesPage {
  files: ChatFile[];
  nextCursor: string | null;
}

export interface SocketAck<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

/** One row of GET /chat/unread-counts */
export interface ChatUnreadRow {
  groupId: string;
  offeredCourseId: string;
  unreadCount: number;
  /** Null when this chat makes a sound. "Always" is a date far in the future. */
  mutedUntil: string | null;
}

export type MuteDuration = "8_HOURS" | "1_WEEK" | "ALWAYS";
