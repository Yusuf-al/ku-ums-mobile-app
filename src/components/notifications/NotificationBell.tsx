import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useUnreadNotificationCount } from "@/hooks/notifications";
import { useTheme } from "@/theme/ThemeProvider";
import { unreadBadge } from "@/lib/notifications";

/** Bell for the Home header, placed beside the chat icon, with the unread count. */
export function NotificationBell() {
  const { colors, radius } = useTheme();
  const { data: unread = 0 } = useUnreadNotificationCount();

  return (
    <Pressable
      onPress={() => router.push("/notifications" as never)}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      style={({ pressed }) => ({
        width: 46,
        height: 46,
        borderRadius: radius.xl,
        backgroundColor: colors.secondary,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Ionicons name={unread > 0 ? "notifications" : "notifications-outline"} size={24} color={colors.primary} />
      {unread > 0 && (
        <View
          style={{
            position: "absolute",
            top: -5,
            right: -5,
            minWidth: 20,
            height: 20,
            paddingHorizontal: 5,
            borderRadius: 10,
            backgroundColor: colors.destructive,
            borderWidth: 2,
            borderColor: colors.background,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text variant="caption" color="#ffffff" style={{ fontSize: 10, lineHeight: 12, fontFamily: "PublicSans_700Bold" }}>
            {unreadBadge(unread)}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
