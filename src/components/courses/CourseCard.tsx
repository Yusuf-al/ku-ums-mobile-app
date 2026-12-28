import { View } from "react-native";
import { Badge, Card, IconTile, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { accentFor } from "@/lib/accent";
import { formatNumber, titleCase } from "@/lib/format";
import type { StatusTone } from "@/theme/tokens";

const COURSE_STATUS_TONE: Record<string, StatusTone> = {
  PLANNED: "info",
  OPEN: "info",
  IN_PROGRESS: "success",
  ONGOING: "success",
  ACTIVE: "success",
  COMPLETED: "neutral",
  CANCELLED: "error",
};

interface CourseCardProps {
  code: string;
  title: string;
  credit: string | number;
  status?: string;
  detail?: string;
  tag?: string;
  onPress?: () => void;
}

export function CourseCard({ code, title, credit, status, detail, tag, onPress }: CourseCardProps) {
  const { scheme } = useTheme();
  const accent = accentFor(code, scheme);

  return (
    <Card onPress={onPress} accessibilityLabel={`${code} ${title}`} style={{ flexDirection: "row", gap: 12 }}>
      <IconTile icon="book-outline" color={accent.color} tint={accent.tint} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="subheading" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" muted>
          {code} · {formatNumber(credit)} {Number(credit) === 1 ? "credit" : "credits"}
        </Text>
        {!!detail && (
          <Text variant="caption" muted numberOfLines={1}>
            {detail}
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 6, marginTop: 2 }}>
          {!!status && <Badge label={titleCase(status)} tone={COURSE_STATUS_TONE[status.toUpperCase()] ?? "neutral"} />}
          {!!tag && <Badge label={tag} tone="warning" />}
        </View>
      </View>
    </Card>
  );
}
