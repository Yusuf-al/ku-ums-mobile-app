import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { Text } from "./Text";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface TextFieldProps extends Omit<TextInputProps, "style"> {
  label: string;
  icon?: IconName;
  /** Adds a show/hide toggle. */
  secure?: boolean;
}

export function TextField({ label, icon, secure, ...props }: TextFieldProps) {
  const { colors, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" color={colors.secondaryForeground}>
        {label}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: 52,
          borderRadius: radius.xl,
          borderWidth: focused ? 2 : 1,
          borderColor: focused ? colors.ring : colors.input,
          backgroundColor: colors.card,
          paddingHorizontal: 14,
          gap: 10,
        }}
      >
        {icon && <Ionicons name={icon} size={20} color={colors.mutedForeground} />}
        <TextInput
          {...props}
          accessibilityLabel={label}
          secureTextEntry={secure && hidden}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          placeholderTextColor={colors.mutedForeground}
          style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.foreground, paddingVertical: 0 }}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
