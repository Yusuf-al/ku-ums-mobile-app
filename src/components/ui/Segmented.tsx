import { Pressable, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "./Text";

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pill tabs, like "This Week | Next Week | All" in the design. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const { colors, radius } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        backgroundColor: colors.muted,
        borderRadius: radius.xl,
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              alignItems: "center",
              paddingVertical: 9,
              borderRadius: radius.lg,
              backgroundColor: selected ? colors.primary : "transparent",
            }}
          >
            <Text variant="label" color={selected ? colors.primaryForeground : colors.mutedForeground}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
