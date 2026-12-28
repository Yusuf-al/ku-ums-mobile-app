import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeProvider";
import { Button } from "./Button";
import { Text } from "./Text";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon = "file-tray-outline", title, description, actionLabel, onAction }: EmptyStateProps) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        gap: 8,
        padding: 28,
        borderRadius: radius["2xl"],
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radius.xl,
          backgroundColor: colors.secondary,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 4,
        }}
      >
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text variant="subheading" align="center">
        {title}
      </Text>
      {description && (
        <Text muted align="center">
          {description}
        </Text>
      )}
      {actionLabel && onAction && (
        <View style={{ marginTop: 8, alignSelf: "stretch" }}>
          <Button label={actionLabel} onPress={onAction} variant="secondary" />
        </View>
      )}
    </View>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Couldn't load this",
  message = "Check your connection, then try again.",
  onRetry,
}: ErrorStateProps) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        alignItems: "center",
        gap: 8,
        padding: 24,
        borderRadius: radius["2xl"],
        backgroundColor: colors.status.error.bg,
      }}
    >
      <Ionicons name="alert-circle-outline" size={30} color={colors.destructive} />
      <Text variant="subheading" color={colors.destructive} align="center">
        {title}
      </Text>
      <Text align="center" color={colors.status.error.fg}>
        {message}
      </Text>
      {onRetry && (
        <View style={{ marginTop: 8, alignSelf: "stretch" }}>
          <Button label="Try again" onPress={onRetry} variant="destructive" />
        </View>
      )}
    </View>
  );
}
