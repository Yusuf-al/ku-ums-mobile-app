import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Text } from "@/components/ui";
import { LinkifiedText } from "./LinkifiedText";
import { MessageAttachment } from "./MessageAttachment";
import { useTheme } from "@/theme/ThemeProvider";
import { formatChatTime } from "@/lib/chat/time";
import { ROLE_LABEL } from "@/lib/chat/permission";
import type { ChatMember, ChatMessage } from "@/types/chat";

interface MessageBubbleProps {
  message: ChatMessage;
  mine: boolean;
  /** First bubble of a run from the same sender: shows name and role. */
  isFirst: boolean;
  /** Last bubble of a run: shows the avatar (and "Seen by" for own messages). */
  isLast: boolean;
  membersById: Map<string, ChatMember>;
  /** Active members other than the sender. */
  recipientCount: number;
  onActions: (message: ChatMessage) => void;
  onShowSeen: (message: ChatMessage) => void;
  onJumpTo: (messageId: string) => void;
}

function quotedFallback(type?: string, fileName?: string | null) {
  if (type === "IMAGE") return "📷 Photo";
  if (type === "FILE") return fileName ? `📎 ${fileName}` : "📎 File";
  return "Original message was deleted";
}

export function MessageBubble({
  message,
  mine,
  isFirst,
  isLast,
  membersById,
  recipientCount,
  onActions,
  onShowSeen,
  onJumpTo,
}: MessageBubbleProps) {
  const { colors, radius } = useTheme();

  const sender = message.sender ?? membersById.get(message.senderId);
  const senderUser = sender?.user;
  const senderName = senderUser?.name ?? "Former member";

  const quoted = message.replyTo;
  const quotedName = quoted
    ? (quoted.sender?.user?.name ?? membersById.get(quoted.senderId)?.user?.name ?? "Member")
    : "";
  const quotedText = quoted?.content?.trim() ? quoted.content : quotedFallback(quoted?.type, quoted?.fileName);

  const hasAttachment = Boolean(message.fileUrl);
  const hasText = Boolean(message.content?.trim());

  const seen = (message.readReceipts ?? []).filter((r) => r.memberId !== message.senderId).length;
  const everyone = recipientCount > 0 && seen >= recipientCount;
  // Set while the message is still on this phone
  const local = message.local;
  const failed = local?.status === "failed";
  const localLabel = failed ? "Not sent. Tap to try again" : local?.progress != null ? `Uploading ${local.progress}%` : "Sending…";
  const seenLabel = seen === 0 ? "Sent" : everyone ? "Seen by everyone" : `Seen by ${seen}`;

  // Messenger-style grouping: tighten the corners that touch a neighbouring bubble.
  const big = radius["2xl"];
  const small = 5;
  const corners = mine
    ? { borderTopLeftRadius: big, borderBottomLeftRadius: big, borderTopRightRadius: isFirst ? big : small, borderBottomRightRadius: isLast ? big : small }
    : { borderTopRightRadius: big, borderBottomRightRadius: big, borderTopLeftRadius: isFirst ? big : small, borderBottomLeftRadius: isLast ? big : small };

  const bubbleBg = mine ? colors.heroFrom : colors.card;
  const textColor = mine ? "#ffffff" : colors.foreground;
  const metaColor = mine ? "rgba(255,255,255,0.75)" : colors.mutedForeground;

  return (
    <View
      style={{
        flexDirection: mine ? "row-reverse" : "row",
        alignItems: "flex-end",
        gap: 8,
        marginTop: isFirst ? 12 : 2,
        paddingHorizontal: 12,
      }}
    >
      <View style={{ width: 30 }}>
        {!mine && isLast && <Avatar name={senderUser?.name} uri={senderUser?.profileImage} size={30} />}
      </View>

      <View style={{ maxWidth: "80%", alignItems: mine ? "flex-end" : "flex-start" }}>
        {!mine && isFirst && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4, marginBottom: 3 }}>
            <Text variant="label" color={colors.ink}>
              {senderName}
            </Text>
            {!!sender?.role && sender.role !== "MEMBER" && (
              <View style={{ backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: 7, paddingVertical: 1 }}>
                <Text variant="caption" color={colors.accentForeground} style={{ fontSize: 10, lineHeight: 14 }}>
                  {ROLE_LABEL[sender.role]}
                </Text>
              </View>
            )}
          </View>
        )}

        <Pressable
          onPress={failed ? () => onActions(message) : undefined}
          onLongPress={() => onActions(message)}
          delayLongPress={250}
          accessibilityHint="Long press for reply and more options"
          style={[
            {
              backgroundColor: bubbleBg,
              borderWidth: mine ? 0 : 1,
              borderColor: colors.border,
              paddingHorizontal: 12,
              paddingTop: 8,
              paddingBottom: 6,
              gap: 6,
              minWidth: 84,
            },
            corners,
          ]}
        >
          {quoted && (
            <Pressable
              onPress={() => onJumpTo(quoted.id)}
              accessibilityLabel={`Go to the message from ${quotedName}`}
              style={{
                borderLeftWidth: 3,
                borderLeftColor: mine ? "rgba(255,255,255,0.85)" : colors.primary,
                backgroundColor: mine ? "rgba(255,255,255,0.16)" : colors.secondary,
                borderRadius: radius.md,
                paddingHorizontal: 10,
                paddingVertical: 6,
                minWidth: 130,
              }}
            >
              <Text variant="label" color={mine ? "#ffffff" : colors.secondaryForeground}>
                {quotedName}
              </Text>
              <Text variant="caption" numberOfLines={2} color={mine ? "rgba(255,255,255,0.85)" : colors.mutedForeground}>
                {quotedText}
              </Text>
            </Pressable>
          )}

          {hasAttachment && (
            <View pointerEvents={local ? "none" : "auto"} style={{ opacity: local ? 0.6 : 1 }}>
              <MessageAttachment message={message} mine={mine} />
            </View>
          )}

          {hasText && <LinkifiedText text={message.content ?? ""} mine={mine} color={textColor} />}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 5 }}>
            {!!message.editedAt && (
              <Text variant="caption" color={metaColor} style={{ fontSize: 10 }}>
                edited
              </Text>
            )}
            <Text variant="caption" color={metaColor} style={{ fontSize: 10 }}>
              {formatChatTime(message.createdAt)}
            </Text>
            {!!local && (
              <Ionicons name={failed ? "alert-circle" : "time-outline"} size={14} color={failed ? "#FFB4AB" : "rgba(255,255,255,0.6)"} />
            )}
            {mine && !local && (
              <Pressable onPress={() => onShowSeen(message)} hitSlop={8} accessibilityLabel={`${seenLabel}. Show details`}>
                <Ionicons
                  name={seen === 0 ? "checkmark" : "checkmark-done"}
                  size={14}
                  color={seen > 0 ? "#7FE6FF" : "rgba(255,255,255,0.6)"}
                />
              </Pressable>
            )}
          </View>
        </Pressable>

        {!!local && (failed || isLast || local.progress != null) && (
          <Pressable onPress={() => onActions(message)} hitSlop={6} style={{ paddingHorizontal: 4, marginTop: 3 }}>
            <Text variant="caption" color={failed ? colors.destructive : colors.mutedForeground}>
              {localLabel}
            </Text>
          </Pressable>
        )}

        {mine && isLast && !local && (
          <Pressable onPress={() => onShowSeen(message)} hitSlop={6} style={{ paddingHorizontal: 4, marginTop: 3 }}>
            <Text variant="caption" color={seen > 0 ? colors.primary : colors.mutedForeground}>
              {seenLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
