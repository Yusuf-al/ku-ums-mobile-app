import { useMemo } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { EmptyState, ErrorState, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { BusCard } from "@/components/bus/BusCard";
import { BusMap } from "@/components/bus/BusMap";
import { useLiveBuses } from "@/hooks/bus";
import { useNow } from "@/hooks/useNow";
import { freshnessOf, sortBuses, toMapPoints } from "@/lib/bus/rules";
import { useTheme } from "@/theme/ThemeProvider";

/** Every active bus. Students and teachers see the same list: it has no names or phone numbers. */
export default function BusListScreen() {
  const { colors } = useTheme();
  const { snapshot, skewMs, isPending, isError, isRefetching, refetch } = useLiveBuses();
  // Only so "2 min ago" keeps counting between the refreshes
  const now = useNow(5_000).getTime();

  const buses = useMemo(() => (snapshot ? sortBuses(snapshot.data, snapshot, now, skewMs) : []), [snapshot, now, skewMs]);
  const points = useMemo(() => (snapshot ? toMapPoints(snapshot.data, snapshot, now, skewMs) : []), [snapshot, now, skewMs]);
  const liveCount = snapshot ? buses.filter((bus) => freshnessOf(bus, snapshot.liveWindowMs, now, skewMs) === "live").length : 0;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader back title="Bus tracking" subtitle={snapshot ? `${liveCount} live now` : undefined} />
      <FlatList
        data={buses}
        keyExtractor={(bus) => bus.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.primary} colors={[colors.primary]} />}
        ListHeaderComponent={
          points.length > 0 ? (
            <View style={{ gap: 8, marginBottom: 4 }}>
              <View style={{ height: 260 }}>
                <BusMap points={points} />
              </View>
              <Text variant="caption" muted>
                Green buses are live. Tap a bus to follow it.
              </Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          isPending ? (
            <SkeletonList count={3} lines={2} />
          ) : isError ? (
            <ErrorState title="Couldn't load the buses" onRetry={() => void refetch()} />
          ) : (
            <EmptyState icon="bus-outline" title="No buses yet" description="Buses will show up here once the transport office adds them." />
          )
        }
        renderItem={({ item }) => (
          <BusCard
            bus={item}
            freshness={snapshot ? freshnessOf(item, snapshot.liveWindowMs, now, skewMs) : "idle"}
            nowMs={now}
            skewMs={skewMs}
            onPress={() => router.push(`/bus/${item.id}` as never)}
          />
        )}
      />
    </SafeAreaView>
  );
}
