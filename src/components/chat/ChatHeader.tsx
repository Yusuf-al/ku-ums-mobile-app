import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useHomeHref } from "@/hooks/useHomeHref";
import { useTheme } from "@/theme/ThemeProvider";

interface ChatHeaderProps {
  title: string;
  subtitle?: string;
  /** Show the chevron that goes back one screen (the room → the chat list). */
  onBack?: () => void;
  backLabel?: string;
  right?: React.ReactNode;
}

/** Always shows a labelled "Home" button, so the student can leave chat from anywhere. */
export function ChatHeader({ title, subtitle, onBack, backLabel = "Back to chat list", right }: ChatHeaderProps) {
  const { colors, radius } = useTheme();
  const homeHref = useHomeHref();

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: colors.background,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      {onBack && (
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel={backLabel} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
      )}

      <View style={{ flex: 1, paddingLeft: onBack ? 0 : 4 }}>
        <Text variant="heading" numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {!!subtitle && (
          <Text variant="caption" muted numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      {right}

      <Pressable
        onPress={() => router.replace(homeHref)}
        accessibilityRole="button"
        accessibilityLabel="Back to Home"
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 5,
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: radius.full,
          backgroundColor: colors.secondary,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Ionicons name="home" size={15} color={colors.secondaryForeground} />
        <Text variant="label" color={colors.secondaryForeground}>
          Home
        </Text>
      </Pressable>
    </View>
  );
}
