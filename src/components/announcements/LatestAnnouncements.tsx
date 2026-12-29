import { View } from "react-native";
import { router } from "expo-router";
import { Card, SectionHeader, SkeletonList, Text } from "@/components/ui";
import { useLatestAnnouncements } from "@/hooks/announcements";
import { AnnouncementCard } from "./AnnouncementCard";

/** The newest announcements for this user, on both Home screens (like the web dashboard card). */
export function LatestAnnouncements() {
  const latest = useLatestAnnouncements();
  const items = latest.data ?? [];

  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title="Announcements" actionLabel="View all" onAction={() => router.push("/announcements" as never)} />
      {latest.isPending ? (
        <SkeletonList count={2} lines={2} />
      ) : latest.isError ? (
        <Card>
          <Text muted>The announcements could not be loaded.</Text>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <Text muted>There are no announcements yet.</Text>
        </Card>
      ) : (
        items.map((item) => (
          <AnnouncementCard key={item.id} compact announcement={item} onPress={() => router.push(`/announcements/${item.id}` as never)} />
        ))
      )}
    </View>
  );
}
