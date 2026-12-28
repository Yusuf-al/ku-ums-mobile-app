import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { typography, type TextVariant, type ThemeColors } from "@/theme/tokens";

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  /** A theme colour name, or any colour string. */
  color?: keyof ThemeColors | (string & {});
  muted?: boolean;
  align?: "left" | "center" | "right";
}

export function Text({ variant = "body", color, muted, align, style, ...props }: TextProps) {
  const { colors } = useTheme();

  const resolved =
    (color && (colors as unknown as Record<string, string>)[color]) ||
    color ||
    (muted ? colors.mutedForeground : variant === "body" || variant === "caption" || variant === "label" ? colors.foreground : colors.ink);

  return (
    <RNText
      {...props}
      style={[typography[variant], { color: resolved as string }, align && { textAlign: align }, style]}
    />
  );
}
