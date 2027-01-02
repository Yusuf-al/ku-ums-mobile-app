import { RefreshControl, ScrollView, View } from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Card, EmptyState, ErrorState, IconTile, SkeletonList, Text } from "@/components/ui";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { useChatOverview, type ChatListItem } from "@/hooks/chat";
import { useMutedChats } from "@/hooks/chatMute";
import { useTheme } from "@/theme/ThemeProvider";
import { chatListStamp } from "@/lib/chat/time";

function previewText(item: ChatListItem): string {
  const message = item.lastMessage;
  if (!message) return item.unavailable ? "Chat isn't available for this course yet" : "No messages yet";
  const mine = message.senderId === item.group?.myMembership.id;
  const body =
    message.content?.trim() || (message.type === "IMAGE" ? "📷 Photo" : message.fileName ? `📎 ${message.fileName}` : "📎 File");
  return `${mine ? "You: " : ""}${body}`;
}

function ChatRow({ item, muted }: { item: ChatListItem; muted: boolean }) {
  const { colors, radius } = useTheme();
  const disabled = item.unavailable || !item.group;

  return (
    <Card
      onPress={disabled ? undefined : () => router.push(`/chat/${item.courseId}` as never)}
      accessibilityLabel={`${item.code} ${item.title}${item.unread ? `, ${item.unread} unread` : ""}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: disabled ? 0.6 : 1 }}
    >
      <IconTile icon="chatbubbles-outline" color={colors.primary} tint={colors.secondary} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Text variant="subheading" numberOfLines={1} style={{ flex: 1 }}>
            {item.code}
          </Text>
          {muted && <Ionicons name="notifications-off-outline" size={15} color={colors.mutedForeground} accessibilityLabel="Muted" />}
          {!!item.lastMessage && (
            <Text variant="caption" color={item.unread ? colors.primary : colors.mutedForeground}>
              {chatListStamp(item.lastMessage.createdAt)}
            </Text>
          )}
        </View>
        <Text variant="caption" muted numberOfLines={1}>
          {item.title}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            variant="body"
            numberOfLines={1}
            color={item.unread ? colors.foreground : colors.mutedForeground}
            style={{ flex: 1, fontFamily: item.unread ? "PublicSans_600SemiBold" : undefined }}
          >
            {item.loading ? "Loading..." : previewText(item)}
          </Text>
          {item.unread > 0 && (
            <View
              accessibilityLabel={`${item.unread} unread messages`}
              style={{
                minWidth: 22,
                height: 22,
                paddingHorizontal: 6,
                borderRadius: radius.full,
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text variant="label" color={colors.primaryForeground}>
                {item.unread > 29 ? "30+" : item.unread}
              </Text>
            </View>
          )}
        </View>
      </View>
      {!disabled && <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />}
    </Card>
  );
}

export default function ChatListScreen() {
  const { colors } = useTheme();
  const overview = useChatOverview();
  const muted = useMutedChats();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await overview.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatHeader title="Course chat" subtitle="One group per course this term" />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        {overview.isLoading && overview.items.length === 0 ? (
          <SkeletonList count={3} lines={3} />
        ) : overview.isError ? (
          <ErrorState title="Couldn't load your courses" onRetry={() => void overview.refetch()} />
        ) : overview.items.length === 0 ? (
          <EmptyState icon="chatbubbles-outline" title="No course chats yet" description="Chats for the courses you register for will appear here." />
        ) : (
          overview.items.map((item) => <ChatRow key={item.courseId} item={item} muted={Boolean(item.group && muted.has(item.group.id))} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
