import type { ChatMessagePolicy, ChatRole } from "@/types/chat";

/** Mirrors the backend rule so the UI can disable the input up front; the server re-checks every send. */
export function canSendMessage(role: ChatRole, policy: ChatMessagePolicy, memberCanSend: boolean): boolean {
  if (role === "ADMIN") return true;
  switch (policy) {
    case "ALL_MEMBERS":
      return true;
    case "SPECIFIC_STUDENTS":
      return role === "MODERATOR" || memberCanSend;
    case "ADMIN_AND_MODERATOR_ONLY":
      return role === "MODERATOR";
    default:
      return false;
  }
}

export function sendBlockedReason(role: ChatRole, policy: ChatMessagePolicy): string {
  switch (policy) {
    case "SPECIFIC_STUDENTS":
      return "You haven't been given permission to send messages in this group.";
    case "ADMIN_AND_MODERATOR_ONLY":
      return "Only teachers and the moderator can send messages right now.";
    case "ADMIN_ONLY":
      return "Only teachers can send messages right now.";
    default:
      return role === "MEMBER" ? "Messaging is disabled for you in this group." : "Messaging is disabled.";
  }
}

export const POLICY_SHORT: Record<ChatMessagePolicy, string> = {
  ALL_MEMBERS: "Everyone can send",
  SPECIFIC_STUDENTS: "Selected students can send",
  ADMIN_AND_MODERATOR_ONLY: "Teachers & moderator only",
  ADMIN_ONLY: "Teachers only",
};

export const ROLE_LABEL: Record<ChatRole, string> = {
  ADMIN: "Teacher",
  MODERATOR: "Moderator",
  MEMBER: "Student",
};
