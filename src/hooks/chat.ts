import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useQueries,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { chatApi } from "@/api/chat.api";
import { useAuth } from "@/context/AuthContext";
import { useAssignedCourses } from "@/hooks/teacher";
import { useRegisteredCourses } from "@/hooks/queries";
import { isActiveOffering } from "@/lib/teacher/attendance";
import { emitWithAck, getChatSocket } from "@/lib/chat/socket";
import type {
  ChatAttachment,
  ChatGroup,
  ChatMessage,
  ChatReadReceipt,
  MessagesPage,
} from "@/types/chat";

type Receipt = Required<ChatReadReceipt>;
type MessagesCache = InfiniteData<MessagesPage, string | undefined>;

const PAGE_SIZE = 30;
const TYPING_TTL_MS = 5_000;

export const chatKeys = {
  group: (courseId: string) => ["chat", "group", courseId] as const,
  members: (groupId: string) => ["chat", "members", groupId] as const,
  messages: (groupId: string) => ["chat", "messages", groupId] as const,
  preview: (groupId: string) => ["chat", "preview", groupId] as const,
};

/** Guards the cache against malformed payloads (for example a raw ack envelope). */
function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const m = value as Partial<ChatMessage>;
  return typeof m.id === "string" && typeof m.chatGroupId === "string" && typeof m.createdAt === "string";
}

/* ------------------------------ simple queries ----------------------------- */

export function useChatGroupByCourse(courseId: string) {
  return useQuery({
    queryKey: chatKeys.group(courseId),
    queryFn: ({ signal }) => chatApi.getGroupByCourse(courseId, signal),
    enabled: Boolean(courseId),
    // The policy and the member's own permission can change while the room is open.
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useChatMembers(groupId: string) {
  return useQuery({
    queryKey: chatKeys.members(groupId),
    queryFn: ({ signal }) => chatApi.getMembers(groupId, signal),
    enabled: Boolean(groupId),
    staleTime: 60_000,
  });
}

/* ------------------------------- chat overview ------------------------------ */

export interface ChatCourse {
  /** The offered-course id used by `GET /chat/groups/by-course/:id`. */
  id: string;
  code: string;
  title: string;
}

/**
 * The courses that have a chat for the signed-in user: registered courses for a
 * student, assigned (and still running) courses for a teacher.
 */
export function useChatCourses() {
  const { role } = useAuth();
  const registered = useRegisteredCourses({ enabled: role === "STUDENT" });
  const assigned = useAssignedCourses({ enabled: role === "TEACHER" });

  const source = role === "TEACHER" ? assigned : registered;

  const data = useMemo<ChatCourse[]>(() => {
    if (role === "TEACHER") {
      return (assigned.data ?? [])
        .filter((c) => isActiveOffering(c.status))
        .map((c) => ({ id: c.id, code: c.course.courseCode, title: c.course.title }));
    }
    return (registered.data ?? []).map((c) => ({ id: c.id, code: c.course.courseCode, title: c.course.title }));
  }, [role, assigned.data, registered.data]);

  return { data, isPending: source.isPending && source.fetchStatus !== "idle", isError: source.isError, refetch: source.refetch };
}

export interface ChatListItem {
  courseId: string;
  code: string;
  title: string;
  group: ChatGroup | null;
  lastMessage: ChatMessage | null;
  unread: number;
  /** True while the group or its latest messages are still loading. */
  loading: boolean;
  /** No chat group exists for this course (yet). */
  unavailable: boolean;
}

export const isUnread = (message: ChatMessage, myMemberId: string) =>
  message.senderId !== myMemberId && !(message.readReceipts ?? []).some((r) => r.memberId === myMemberId);

/**
 * One row per registered course, with the latest message and unread count.
 *
 * The backend has no "my groups" or unread-count endpoint yet, so this is
 * assembled from `by-course` + the newest page of messages per group, and the
 * unread count is capped by that page (30). A `GET /chat/my-groups` endpoint
 * returning `{ group, lastMessage, unreadCount }` would replace all of it.
 *
 * With `live`, it joins every group's socket room and refreshes previews when
 * messages arrive, which keeps the Home badge current.
 */
export function useChatOverview({ live = true }: { live?: boolean } = {}) {
  const qc = useQueryClient();
  const courses = useChatCourses();
  const list = courses.data;

  const groupQueries = useQueries({
    queries: list.map((course) => ({
      queryKey: chatKeys.group(course.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => chatApi.getGroupByCourse(course.id, signal),
      retry: false,
      staleTime: 60_000,
    })),
  });

  const groupIds = groupQueries.map((q) => q.data?.id ?? "");

  const previewQueries = useQueries({
    queries: groupIds.map((groupId) => ({
      queryKey: chatKeys.preview(groupId),
      queryFn: ({ signal }: { signal: AbortSignal }) => chatApi.getMessages(groupId, { limit: PAGE_SIZE }, signal),
      enabled: Boolean(groupId),
      staleTime: 15_000,
    })),
  });

  const joinKey = groupIds.filter(Boolean).join(",");

  useEffect(() => {
    if (!live || !joinKey) return;
    const ids = joinKey.split(",");
    const socket = getChatSocket();

    const join = () => ids.forEach((groupId) => socket.emit("chat:join", { groupId }));
    const refresh = (message?: { chatGroupId?: string }) => {
      if (message?.chatGroupId) qc.invalidateQueries({ queryKey: chatKeys.preview(message.chatGroupId) });
    };

    socket.on("connect", join);
    socket.on("message:new", refresh);
    socket.on("message:updated", refresh);
    socket.on("message:deleted", refresh);
    if (socket.connected) join();

    return () => {
      socket.off("connect", join);
      socket.off("message:new", refresh);
      socket.off("message:updated", refresh);
      socket.off("message:deleted", refresh);
    };
  }, [live, joinKey, qc]);

  const items: ChatListItem[] = list.map((course, i) => {
    const groupQuery = groupQueries[i];
    const previewQuery = previewQueries[i];
    const group = groupQuery?.data ?? null;
    const messages = previewQuery?.data?.messages ?? [];
    const myMemberId = group?.myMembership.id ?? "";

    return {
      courseId: course.id,
      code: course.code,
      title: course.title,
      group,
      lastMessage: messages[messages.length - 1] ?? null,
      unread: group ? messages.filter((m) => isUnread(m, myMemberId)).length : 0,
      loading: Boolean(groupQuery?.isPending) || (Boolean(group) && Boolean(previewQuery?.isPending)),
      unavailable: Boolean(groupQuery?.isError),
    };
  });

  return {
    items,
    totalUnread: items.reduce((sum, item) => sum + item.unread, 0),
    isLoading: courses.isPending || items.some((item) => item.loading),
    isError: courses.isError,
    refetch: async () => {
      await courses.refetch();
      await Promise.allSettled([
        ...groupQueries.map((q) => q.refetch()),
        ...previewQueries.map((q) => (q.fetchStatus === "idle" && q.data === undefined ? Promise.resolve() : q.refetch())),
      ]);
    },
  };
}

/* ---------------------------------- the room --------------------------------- */

export function useChatRoom(groupId: string) {
  const qc = useQueryClient();
  const key = useMemo(() => chatKeys.messages(groupId), [groupId]);

  const [connected, setConnected] = useState(false);
  const [typing, setTyping] = useState<Record<string, number>>({});

  const query = useInfiniteQuery({
    queryKey: key,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => chatApi.getMessages(groupId, { cursor: pageParam, limit: PAGE_SIZE }, signal),
    getNextPageParam: (last) => (last.hasMore ? (last.nextCursor ?? undefined) : undefined),
    enabled: Boolean(groupId),
  });

  // pages[0] is newest; display oldest -> newest.
  const messages = useMemo(
    () => [...(query.data?.pages ?? [])].reverse().flatMap((page) => page.messages),
    [query.data]
  );

  const patchAll = useCallback(
    (fn: (list: ChatMessage[]) => ChatMessage[]) => {
      qc.setQueryData<MessagesCache>(key, (old) =>
        old ? { ...old, pages: old.pages.map((page) => ({ ...page, messages: fn(page.messages) })) } : old
      );
    },
    [qc, key]
  );

  const upsertMessage = useCallback(
    (message: ChatMessage) => {
      if (!isChatMessage(message)) return;

      qc.setQueryData<MessagesCache>(key, (old) => {
        if (!old) return old;
        const exists = old.pages.some((page) => page.messages.some((item) => item.id === message.id));

        if (exists) {
          return {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              messages: page.messages.map((item) => (item.id === message.id ? message : item)),
            })),
          };
        }

        const [first, ...rest] = old.pages;
        return first ? { ...old, pages: [{ ...first, messages: [...first.messages, message] }, ...rest] } : old;
      });

      qc.invalidateQueries({ queryKey: chatKeys.preview(groupId) });
    },
    [qc, key, groupId]
  );

  const applyReceipts = useCallback(
    (receipts: Receipt[]) => {
      if (!Array.isArray(receipts) || !receipts.length) return;

      const byMessage = new Map<string, Receipt[]>();
      receipts.forEach((r) => byMessage.set(r.messageId, [...(byMessage.get(r.messageId) ?? []), r]));

      patchAll((list) =>
        list.map((message) => {
          const incoming = byMessage.get(message.id);
          if (!incoming) return message;
          const existing = message.readReceipts ?? [];
          const known = new Set(existing.map((r) => r.memberId));
          const fresh = incoming.filter((r) => !known.has(r.memberId));
          return fresh.length ? { ...message, readReceipts: [...existing, ...fresh] } : message;
        })
      );
    },
    [patchAll]
  );

  // Socket listeners and room subscription.
  useEffect(() => {
    if (!groupId) return;
    const socket = getChatSocket();

    const joinRoom = () => {
      setConnected(false);
      socket.emit("chat:join", { groupId }, (ack?: { success: boolean; message?: string }) => {
        setConnected(Boolean(ack?.success));
        if (!ack?.success && __DEV__) console.warn("Chat room join failed:", ack?.message);
      });
    };

    const onConnect = () => {
      joinRoom();
      // Catch up on anything that arrived while disconnected.
      qc.invalidateQueries({ queryKey: key });
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (error: Error) => {
      if (__DEV__) console.warn("Socket connection error:", error.message);
      setConnected(false);
    };

    const onNew = (message: ChatMessage) => {
      if (message?.chatGroupId === groupId) upsertMessage(message);
    };
    const onDeleted = (payload: { id: string; chatGroupId: string }) => {
      if (payload?.chatGroupId === groupId) patchAll((list) => list.filter((m) => m.id !== payload.id));
    };
    const onReadUpdated = (payload: { receipts: Receipt[] }) => applyReceipts(payload?.receipts ?? []);

    const onTypingStart = (p: { userId: string; groupId: string }) => {
      if (p.groupId !== groupId) return;
      setTyping((cur) => ({ ...cur, [p.userId]: Date.now() + TYPING_TTL_MS }));
    };
    const onTypingStop = (p: { userId: string; groupId: string }) => {
      if (p.groupId !== groupId) return;
      setTyping((cur) => {
        const next = { ...cur };
        delete next[p.userId];
        return next;
      });
    };
    const onGroupUpdated = () => qc.invalidateQueries({ queryKey: ["chat", "group"] });

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("message:new", onNew);
    socket.on("message:updated", onNew);
    socket.on("message:deleted", onDeleted);
    socket.on("message:read:updated", onReadUpdated);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);
    socket.on("group:updated", onGroupUpdated);

    if (socket.connected) joinRoom();

    // No chat:leave on unmount: the chat list and Home badge keep the room joined
    // for live unread counts, and the socket is closed on sign-out.
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("message:new", onNew);
      socket.off("message:updated", onNew);
      socket.off("message:deleted", onDeleted);
      socket.off("message:read:updated", onReadUpdated);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
      socket.off("group:updated", onGroupUpdated);
    };
  }, [groupId, key, qc, upsertMessage, patchAll, applyReceipts]);

  // Expire typing indicators if typing:stop is missed.
  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setTyping((cur) => Object.fromEntries(Object.entries(cur).filter(([, expiry]) => expiry > now)));
    }, 1500);
    return () => clearInterval(timer);
  }, [typing]);

  const send = useCallback(
    async (input: { content?: string; replyToMessageId?: string | null; attachment?: ChatAttachment | null }) => {
      const body = {
        content: input.content ?? "",
        type: input.attachment
          ? input.attachment.fileResourceType === "image"
            ? ("IMAGE" as const)
            : ("FILE" as const)
          : ("TEXT" as const),
        replyToMessageId: input.replyToMessageId ?? null,
        attachment: input.attachment ?? null,
      };

      const socket = getChatSocket();
      const saved = socket.connected
        ? await emitWithAck<ChatMessage>(socket, "message:send", { groupId, ...body })
        : await chatApi.createMessage(groupId, body);

      upsertMessage(saved);
      return saved;
    },
    [groupId, upsertMessage]
  );

  const edit = useCallback(
    async (messageId: string, content: string) => {
      const socket = getChatSocket();
      const saved = socket.connected
        ? await emitWithAck<ChatMessage>(socket, "message:edit", { messageId, content })
        : await chatApi.editMessage(messageId, content);
      upsertMessage(saved);
      return saved;
    },
    [upsertMessage]
  );

  const markRead = useCallback(
    async (messageIds: string[]) => {
      for (let i = 0; i < messageIds.length; i += 100) {
        const chunk = messageIds.slice(i, i + 100);
        try {
          const socket = getChatSocket();
          const receipts = socket.connected
            ? await emitWithAck<Receipt[]>(socket, "message:read", { groupId, messageIds: chunk })
            : await chatApi.markRead(groupId, chunk);
          applyReceipts(receipts);
        } catch (error) {
          if (__DEV__) console.warn("Could not mark messages as read:", error);
        }
      }
      qc.invalidateQueries({ queryKey: chatKeys.preview(groupId) });
    },
    [groupId, applyReceipts, qc]
  );

  const typingRef = useRef({ lastSent: 0 });
  const notifyTyping = useCallback(
    (isTyping: boolean) => {
      const socket = getChatSocket();
      if (!socket.connected) return;
      const now = Date.now();
      if (isTyping) {
        if (now - typingRef.current.lastSent < 2000) return;
        typingRef.current.lastSent = now;
        socket.emit("typing:start", { groupId });
      } else {
        typingRef.current.lastSent = 0;
        socket.emit("typing:stop", { groupId });
      }
    },
    [groupId]
  );

  return {
    messages,
    isLoading: query.isPending,
    isError: query.isError,
    error: query.error,
    hasOlder: Boolean(query.hasNextPage),
    isFetchingOlder: query.isFetchingNextPage,
    fetchOlder: query.fetchNextPage,
    connected,
    typingUserIds: Object.keys(typing),
    send,
    edit,
    markRead,
    notifyTyping,
    refetch: query.refetch,
  };
}
