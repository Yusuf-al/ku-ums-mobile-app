import { useMemo, useState } from "react";
import { Alert, FlatList, Linking, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button, EmptyState, ErrorState, ScreenHeader, SkeletonList } from "@/components/ui";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "@/hooks/notifications";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";
import { env } from "@/config/env";
import { resolveNotificationTarget } from "@/lib/notifications";
import type { AppNotification } from "@/types/notification";

/** Notifications for the signed-in student or teacher. Same screen for both roles. */
export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const query = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [now] = useState(() => Date.now());

  // A new notification shifts the pages, so the same one can show up twice until both are refetched.
  const items = useMemo(
    () => [...new Map((query.data?.pages.flatMap((page) => page.data) ?? []).map((item) => [item.id, item])).values()],
    [query.data]
  );
  const unreadCount = query.data?.pages[0]?.unreadCount ?? 0;

  const open = (notification: AppNotification) => {
    if (!notification.isRead) markRead.mutate(notification.id);
    const target = resolveNotificationTarget(notification.link, role, env.webPortalUrl);

    if (target.kind === "app") {
      // It says that something changed, so nothing cached may be shown for it (as on the web).
      void queryClient.invalidateQueries();
      router.push(target.href as never);
      return;
    }
    const url = target.url;
    Alert.alert(notification.title, "This is handled on the web portal.", [
      { text: "Close", style: "cancel" },
      ...(url ? [{ text: "Open web portal", onPress: () => void Linking.openURL(url).catch(() => undefined) }] : []),
    ]);
  };

  const confirmMarkAll = () =>
    markAll.mutate(undefined, {
      onError: (error) => Alert.alert("Couldn't mark all as read", error instanceof Error ? error.message : "Please try again."),
    });

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader back title="Notifications" subtitle={unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 10 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={colors.primary} colors={[colors.primary]} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        ListHeaderComponent={
          unreadCount > 0 ? (
            <View style={{ marginBottom: 4 }}>
              <Button label="Mark all as read" icon="checkmark-done-outline" variant="secondary" onPress={confirmMarkAll} loading={markAll.isPending} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          query.isPending ? (
            <SkeletonList count={5} lines={2} />
          ) : query.isError ? (
            <ErrorState title="Couldn't load notifications" onRetry={() => void query.refetch()} />
          ) : (
            <EmptyState icon="notifications-outline" title="No notifications yet" description="Announcements, results and other updates for you will show up here." />
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? <SkeletonList count={1} lines={2} /> : query.hasNextPage ? <Button label="Load more" variant="secondary" onPress={() => void query.fetchNextPage()} /> : undefined
        }
        renderItem={({ item }) => <NotificationItem notification={item} now={now} onOpen={open} />}
      />
    </SafeAreaView>
  );
}
