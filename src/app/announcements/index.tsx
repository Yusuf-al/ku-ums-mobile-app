import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button, EmptyState, ErrorState, ScreenHeader, Segmented, SkeletonList, TextField } from "@/components/ui";
import { AnnouncementCard } from "@/components/announcements/AnnouncementCard";
import { useAnnouncementFeed } from "@/hooks/announcements";
import { useTheme } from "@/theme/ThemeProvider";
import type { AnnouncementScope } from "@/types/announcement";

const ALL = "ALL";
/** Five pills have to fit one row. */
const SHORT_LABELS: Record<AnnouncementScope, string> = { UNIVERSITY: "University", SCHOOL: "School", DISCIPLINE: "Discipline", ADMISSION_SESSION: "Session" };
const FILTERS = [{ value: ALL, label: "All" }, ...(Object.keys(SHORT_LABELS) as AnnouncementScope[]).map((value) => ({ value, label: SHORT_LABELS[value] }))];

/** Every announcement meant for this user, newest first. Same screen for students and teachers. */
export default function AnnouncementsScreen() {
  const { colors } = useTheme();
  const [scope, setScope] = useState<string>(ALL);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const feed = useAnnouncementFeed(scope === ALL ? null : (scope as AnnouncementScope), search);
  const items = feed.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader back title="Announcements" subtitle="For you" />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
        refreshControl={<RefreshControl refreshing={feed.isRefetching && !feed.isFetchingNextPage} onRefresh={() => void feed.refetch()} tintColor={colors.primary} colors={[colors.primary]} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <TextField
              label="Search"
              icon="search-outline"
              value={draft}
              onChangeText={(text) => {
                setDraft(text);
                if (!text) setSearch("");
              }}
              onSubmitEditing={() => setSearch(draft.trim())}
              returnKeyType="search"
              placeholder="Search announcements"
              autoCapitalize="none"
            />
            <Segmented options={FILTERS} value={scope} onChange={setScope} />
          </View>
        }
        ListEmptyComponent={
          feed.isPending ? (
            <SkeletonList count={4} lines={2} />
          ) : feed.isError ? (
            <ErrorState title="Couldn't load announcements" onRetry={() => void feed.refetch()} />
          ) : (
            <EmptyState
              icon="megaphone-outline"
              title={search || scope !== ALL ? "Nothing matches" : "No announcements yet"}
              description={search || scope !== ALL ? "Try a different search or audience." : "New announcements for you will show up here."}
            />
          )
        }
        ListFooterComponent={
          feed.isFetchingNextPage ? (
            <SkeletonList count={1} lines={2} />
          ) : feed.hasNextPage ? (
            <Button label="Load more" variant="secondary" onPress={() => void feed.fetchNextPage()} />
          ) : undefined
        }
        renderItem={({ item }) => <AnnouncementCard announcement={item} onPress={() => router.push(`/announcements/${item.id}` as never)} />}
      />
    </SafeAreaView>
  );
}
