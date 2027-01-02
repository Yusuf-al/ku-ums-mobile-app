import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState, ErrorState, Skeleton, Text } from "@/components/ui";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { MuteButton } from "@/components/chat/MuteButton";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { MessageComposer } from "@/components/chat/MessageComposer";
import { MessageActionsSheet, SeenBySheet } from "@/components/chat/ChatSheets";
import { isUnread, useChatCourses, useChatGroupByCourse, useChatMembers, useChatRoom } from "@/hooks/chat";
import { setOpenChat } from "@/lib/push";
import { useTheme } from "@/theme/ThemeProvider";
import { canSendMessage, POLICY_SHORT, sendBlockedReason } from "@/lib/chat/permission";
import { chatDayKey, chatDayLabel } from "@/lib/chat/time";
import type { PickedFile } from "@/lib/chat/upload";
import type { ChatMember, ChatMessage } from "@/types/chat";

export default function ChatRoomScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { colors } = useTheme();

  // No alert for a message that appears on the screen anyway
  useFocusEffect(
    useCallback(() => {
      setOpenChat(courseId);
      return () => setOpenChat(null);
    }, [courseId])
  );

  const groupQuery = useChatGroupByCourse(courseId);
  const group = groupQuery.data;
  const groupId = group?.id ?? "";

  const membersQuery = useChatMembers(groupId);
  const room = useChatRoom(groupId);
  const courses = useChatCourses();
  const course = courses.data.find((c) => c.id === courseId);

  const me = group?.myMembership;
  const policy = group?.policy?.messagePolicy ?? "ALL_MEMBERS";
  const allowed = me ? canSendMessage(me.role, policy, me.canSendMessage) : false;

  const membersById = useMemo(() => {
    const map = new Map<string, ChatMember>();
    (membersQuery.data ?? []).forEach((member) => map.set(member.id, member));
    if (me) map.set(me.id, me);
    return map;
  }, [membersQuery.data, me]);

  const activeCount = membersQuery.data?.length ?? 0;

  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [actionsFor, setActionsFor] = useState<ChatMessage | null>(null);
  const [seenFor, setSeenFor] = useState<ChatMessage | null>(null);

  // Newest first, because the list is inverted (the latest message sits at the bottom).
  const data = useMemo(() => [...room.messages].reverse(), [room.messages]);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  /* ---- mark incoming messages as read while the room is open and the app is active ---- */
  const requested = useRef(new Set<string>());
  const { markRead, appActive } = room;
  const myId = me?.id;
  useEffect(() => {
    if (!myId || !appActive) return;
    const ids = room.messages
      .filter((m) => isUnread(m, myId) && !requested.current.has(m.id))
      .map((m) => m.id);
    if (!ids.length) return;
    ids.forEach((id) => requested.current.add(id));
    void markRead(ids);
  }, [room.messages, myId, appActive, markRead]);

  const typingNames = room.typingUserIds
    .filter((userId) => userId !== me?.userId)
    .map((userId) => [...membersById.values()].find((m) => m.userId === userId)?.user.name)
    .filter((name): name is string => Boolean(name));

  const jumpTo = useCallback(
    (messageId: string) => {
      const index = data.findIndex((m) => m.id === messageId);
      if (index === -1) {
        Alert.alert("Message not loaded", "Scroll up to load older messages, then tap the quote again.");
        return;
      }
      listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    },
    [data]
  );

  const send = (content: string, file: PickedFile | null) => {
    if (!me) return;
    room.send({ content, replyTo, file, sender: me });
    setReplyTo(null);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const saveEdit = async (content: string) => {
    if (!editing) return;
    await room.edit(editing.id, content);
    setEditing(null);
  };

  // A message that is not on the server yet cannot be replied to or edited.
  const openActions = (message: ChatMessage) => {
    if (!message.local) return setActionsFor(message);
    if (message.local.status === "failed") {
      Alert.alert("Message not sent", message.local.error, [
        { text: "Try again", onPress: () => room.retry(message.id) },
        { text: "Delete", style: "destructive", onPress: () => room.discard(message.id) },
        { text: "Cancel", style: "cancel" },
      ]);
    } else if (message.local.progress !== null) {
      Alert.alert("Uploading file", undefined, [
        { text: "Cancel upload", style: "destructive", onPress: () => room.discard(message.id) },
        { text: "Keep uploading", style: "cancel" },
      ]);
    }
  };

  const title = course?.code ?? group?.name ?? "Course chat";
  const subtitle = course ? `${course.title} · ${POLICY_SHORT[policy]}` : group ? POLICY_SHORT[policy] : undefined;

  const goToList = () => (router.canGoBack() ? router.back() : router.replace("/chat" as never));

  const header = (
    <ChatHeader
      title={title}
      subtitle={subtitle}
      onBack={goToList}
      right={
        group ? (
          <>
            <View
              accessibilityLabel={room.connected ? "Live" : "Connecting"}
              style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: room.connected ? colors.status.success.fg : colors.status.warning.fg }}
            />
            <MuteButton groupId={group.id} />
            <Pressable
              onPress={() => router.push(`/chat/files/${courseId}` as never)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Media and files"
              style={({ pressed }) => ({ padding: 6, opacity: pressed ? 0.6 : 1 })}
            >
              <Ionicons name="images-outline" size={22} color={colors.primary} />
            </Pressable>
          </>
        ) : undefined
      }
    />
  );

  /* ---- states before the room is ready ---- */
  if (groupQuery.isPending) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={{ padding: 16, gap: 12 }}>
          <Skeleton height={44} width="60%" radius={18} />
          <Skeleton height={44} width="70%" radius={18} style={{ alignSelf: "flex-end" }} />
          <Skeleton height={64} width="55%" radius={18} />
        </View>
      </SafeAreaView>
    );
  }

  if (groupQuery.isError || !group || !me) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={{ padding: 16 }}>
          <EmptyState
            icon="chatbubbles-outline"
            title="Chat isn't available yet"
            description={groupQuery.error?.message ?? "This course doesn't have a chat group yet."}
            actionLabel="Back to chat list"
            onAction={goToList}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {header}

      {/* Follows the keyboard frame by frame. Android draws the app behind the keyboard, so it needs this too. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {room.isLoading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : room.isError ? (
          <View style={{ flex: 1, padding: 16, justifyContent: "center" }}>
            <ErrorState title="Couldn't load messages" message={room.error?.message} onRetry={() => void room.refetch()} />
          </View>
        ) : room.messages.length === 0 ? (
          <View style={{ flex: 1, padding: 16, justifyContent: "center" }}>
            <EmptyState icon="chatbubble-ellipses-outline" title="No messages yet" description={allowed ? "Say hello to your classmates and teachers." : "Messages will appear here."} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={data}
            inverted
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingVertical: 12 }}
            onEndReachedThreshold={0.3}
            onEndReached={() => {
              if (room.hasOlder && !room.isFetchingOlder) void room.fetchOlder();
            }}
            onScrollToIndexFailed={(info) => {
              listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
            }}
            ListFooterComponent={
              room.isFetchingOlder ? (
                <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
              ) : !room.hasOlder ? (
                <Text variant="caption" muted align="center" style={{ paddingVertical: 12 }}>
                  Beginning of the conversation
                </Text>
              ) : undefined
            }
            renderItem={({ item, index }) => {
              const older = data[index + 1]; // previous in time
              const newer = data[index - 1]; // next in time
              const day = chatDayKey(item.createdAt);
              const newDay = !older || chatDayKey(older.createdAt) !== day;
              const isFirst = newDay || older.senderId !== item.senderId;
              const isLast = !newer || newer.senderId !== item.senderId || chatDayKey(newer.createdAt) !== day;

              return (
                <View>
                  {newDay && (
                    <View style={{ alignItems: "center", marginTop: 14, marginBottom: 2 }}>
                      <View style={{ backgroundColor: colors.muted, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 3 }}>
                        <Text variant="caption" muted>
                          {chatDayLabel(item.createdAt)}
                        </Text>
                      </View>
                    </View>
                  )}
                  <MessageBubble
                    message={item}
                    mine={item.senderId === me.id}
                    isFirst={isFirst}
                    isLast={isLast}
                    membersById={membersById}
                    recipientCount={Math.max(activeCount - 1, 0)}
                    onActions={openActions}
                    onShowSeen={setSeenFor}
                    onJumpTo={jumpTo}
                  />
                </View>
              );
            }}
          />
        )}

        {typingNames.length > 0 && (
          <Text variant="caption" muted style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
            {typingNames.length === 1 ? `${typingNames[0]} is typing…` : "Several people are typing…"}
          </Text>
        )}

        <MessageComposer
          canSend={allowed}
          blockedReason={sendBlockedReason(me.role, policy)}
          replyTo={replyTo}
          editing={editing}
          membersById={membersById}
          onCancelContext={() => {
            setReplyTo(null);
            setEditing(null);
          }}
          onSend={send}
          onSaveEdit={saveEdit}
          onTyping={room.notifyTyping}
        />
      </KeyboardAvoidingView>

      <MessageActionsSheet
        message={actionsFor}
        mine={actionsFor?.senderId === me.id}
        canReply={allowed}
        onClose={() => setActionsFor(null)}
        onReply={(message) => {
          setEditing(null);
          setReplyTo(message);
        }}
        onEdit={(message) => {
          setReplyTo(null);
          setEditing(message);
        }}
        onShowSeen={setSeenFor}
      />
      <SeenBySheet message={seenFor} membersById={membersById} onClose={() => setSeenFor(null)} />
    </SafeAreaView>
  );
}
