import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";

/** Chat icon for the Home header, with an optional unread badge. */
export function ChatEntryButton({ unread = 0 }: { unread?: number }) {
  const { colors, radius } = useTheme();

  return (
    <Pressable
      onPress={() => router.push("/chat" as never)}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Course chat, ${unread} unread` : "Course chat"}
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
      <Ionicons name="chatbubbles" size={24} color={colors.primary} />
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
            {unread > 9 ? "9+" : unread}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
