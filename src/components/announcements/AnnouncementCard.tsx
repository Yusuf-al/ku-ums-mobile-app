import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatIsoDate } from "@/lib/datetime";
import { SCOPE_LABELS, getAudience } from "@/lib/announcements";
import type { Announcement } from "@/types/announcement";

interface Props {
  announcement: Announcement;
  onPress: () => void;
  /** Home shows a tighter two-line preview. */
  compact?: boolean;
}

export function AnnouncementCard({ announcement, onPress, compact }: Props) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={`Announcement: ${announcement.title}`} style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ width: 4, borderRadius: 2, backgroundColor: colors.primary }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {announcement.title}
          </Text>
          <Text muted numberOfLines={compact ? 2 : 3}>
            {announcement.excerpt}
          </Text>
          <Text variant="caption" muted numberOfLines={1}>
            {getAudience(announcement)} · {formatIsoDate(announcement.publishedAt ?? announcement.createdAt)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} style={{ alignSelf: "center" }} />
      </View>
      {!compact && (
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          <Badge label={SCOPE_LABELS[announcement.scope] ?? announcement.scope} tone="info" />
          {announcement.attachmentCount > 0 && (
            <Badge label={`${announcement.attachmentCount} file${announcement.attachmentCount === 1 ? "" : "s"}`} tone="neutral" />
          )}
        </View>
      )}
    </Card>
  );
}
