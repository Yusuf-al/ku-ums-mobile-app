import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { formatIsoDateTime } from "@/lib/datetime";
import { isNetworkError } from "@/lib/offline";
import { useTheme } from "@/theme/ThemeProvider";

interface OfflineNoticeProps {
  /** The main query of the screen */
  query: { data: unknown; error: unknown; failureReason: unknown; dataUpdatedAt: number };
}

/** Says from when the data is, while it cannot be refreshed. */
export function OfflineNotice({ query }: OfflineNoticeProps) {
  const { colors, radius } = useTheme();
  if (query.data === undefined || !(isNetworkError(query.error) || isNetworkError(query.failureReason))) return null;

  const { fg, bg } = colors.status.warning;
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: bg }}
    >
      <Ionicons name="cloud-offline-outline" size={18} color={fg} />
      <Text variant="caption" color={fg} style={{ flex: 1 }}>
        No internet. Saved {formatIsoDateTime(new Date(query.dataUpdatedAt).toISOString())}.
      </Text>
    </View>
  );
}
