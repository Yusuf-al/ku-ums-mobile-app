import { Pressable, Switch, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "./Text";

interface SettingRowProps {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  caption?: string;
  last?: boolean;
  disabled?: boolean;
  /** A switch */
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  /** Or a row that opens something */
  onPress?: () => void;
}

export function SettingRow({ icon, label, caption, last, disabled, value, onValueChange, onPress }: SettingRowProps) {
  const { colors } = useTheme();
  const body = (
    <>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        {!!caption && (
          <Text variant="caption" muted>
            {caption}
          </Text>
        )}
      </View>
    </>
  );
  const style = {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 54,
    paddingVertical: 10,
    borderBottomWidth: last ? 0 : 1,
    borderBottomColor: colors.border,
    opacity: disabled ? 0.5 : 1,
  } as const;

  if (onPress) {
    return (
      <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [style, pressed && { opacity: 0.7 }]}>
        {body}
        <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
      </Pressable>
    );
  }
  return (
    <View style={style}>
      {body}
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor="#ffffff"
      />
    </View>
  );
}
