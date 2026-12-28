import { ActivityIndicator, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { Text } from "./Text";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  size?: "md" | "sm";
}

export function Button({
  label,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  fullWidth = true,
  size = "md",
}: ButtonProps) {
  const { colors, radius } = useTheme();

  const palette = {
    primary: { bg: colors.primary, fg: colors.primaryForeground, border: colors.primary },
    secondary: { bg: colors.secondary, fg: colors.secondaryForeground, border: colors.secondary },
    ghost: { bg: "transparent", fg: colors.primary, border: colors.border },
    destructive: { bg: colors.status.error.bg, fg: colors.destructive, border: colors.status.error.bg },
  }[variant];

  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => ({
        height: size === "sm" ? 40 : 50,
        borderRadius: radius.xl,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: fullWidth ? "stretch" : "flex-start",
        paddingHorizontal: 20,
        opacity: inactive ? 0.6 : pressed ? 0.88 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon && <Ionicons name={icon} size={18} color={palette.fg} />}
          <Text style={{ color: palette.fg, fontFamily: fonts.bodyBold, fontSize: size === "sm" ? 13 : 15 }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
