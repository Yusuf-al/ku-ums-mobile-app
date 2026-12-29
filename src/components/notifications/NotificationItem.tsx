import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { notificationIcon, relativeTime } from "@/lib/notifications";
import type { AppNotification } from "@/types/notification";

export function NotificationItem({ notification, now, onOpen }: { notification: AppNotification; now: number; onOpen: (n: AppNotification) => void }) {
  const { colors, radius } = useTheme();
  const { type, title, message, isRead, createdAt } = notification;

  return (
    <Pressable
      onPress={() => onOpen(notification)}
      accessibilityRole="button"
      accessibilityLabel={`${isRead ? "" : "Unread. "}${title}. ${message}. ${relativeTime(createdAt, now)}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 12,
        padding: 14,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: isRead ? colors.border : colors.primary,
        backgroundColor: isRead ? colors.card : colors.secondary,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={notificationIcon(type)} size={22} color={isRead ? colors.mutedForeground : colors.primary} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant={isRead ? "body" : "bodyStrong"} numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" muted numberOfLines={3}>
          {message}
        </Text>
        <Text variant="caption" muted>
          {relativeTime(createdAt, now)}
        </Text>
      </View>
      {!isRead && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.destructive, marginTop: 6 }} />}
    </Pressable>
  );
}
