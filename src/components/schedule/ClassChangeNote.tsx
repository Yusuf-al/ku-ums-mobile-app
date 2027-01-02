import { View } from "react-native";
import { Badge, Text } from "@/components/ui";
import { changeText, type ClassNotice, type ClassOccurrence } from "@/lib/schedule";
import type { StatusTone } from "@/theme/tokens";

const NOTICE_META: Record<ClassNotice, { label: string; tone: StatusTone }> = {
  CANCELLED: { label: "Cancelled", tone: "error" },
  MOVED_AWAY: { label: "Moved", tone: "warning" },
  MOVED_HERE: { label: "New time", tone: "info" },
};

/** What the teacher changed about this class, with their note. Nothing for a normal class. */
export function ClassChangeNote({ item }: { item: Pick<ClassOccurrence, "notice" | "change"> }) {
  if (!item.notice) return null;
  const meta = NOTICE_META[item.notice];

  return (
    <View style={{ gap: 4 }}>
      <Badge label={meta.label} tone={meta.tone} dot />
      <Text variant="caption">{changeText(item)}</Text>
      {!!item.change?.note && (
        <Text variant="caption" muted>
          “{item.change.note}”
        </Text>
      )}
    </View>
  );
}
