import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chatApi } from "@/api/chat.api";
import { formatIsoDateTime } from "@/lib/datetime";
import type { MuteDuration } from "@/types/chat";

const key = ["chat", "muted"] as const;

/** groupId -> muted until. Only the chats that are muted now. */
export function useMutedChats(): Map<string, string> {
  const { data } = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await chatApi.getUnreadCounts(signal)) ?? [],
    select: (rows) => new Map(rows.flatMap((row) => (row.mutedUntil ? [[row.groupId, row.mutedUntil] as const] : []))),
  });
  return data ?? new Map();
}

export function useMuteChat(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (duration: MuteDuration | null) => chatApi.mute(groupId, duration),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/** "Always" is saved as the year 9999. */
export const mutedText = (until: string) => (until.startsWith("9999") ? "Muted" : `Muted until ${formatIsoDateTime(until)}`);
