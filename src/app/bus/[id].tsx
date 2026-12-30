import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Card, EmptyState, ErrorState, ScreenHeader, Skeleton, Text } from "@/components/ui";
import { BusCard } from "@/components/bus/BusCard";
import { BusMap } from "@/components/bus/BusMap";
import { useLiveBuses } from "@/hooks/bus";
import { useNow } from "@/hooks/useNow";
import { compassPoint, freshnessOf, toMapPoints } from "@/lib/bus/rules";
import { useTheme } from "@/theme/ThemeProvider";

/** One bus on the map, following it while it moves. */
export default function BusDetailScreen() {
  const { colors, radius } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { snapshot, skewMs, isPending, isError, refetch } = useLiveBuses();
  const now = useNow(5_000).getTime();
  const [follow, setFollow] = useState(true);

  const bus = snapshot?.data.find((item) => item.id === id);
  const freshness = bus && snapshot ? freshnessOf(bus, snapshot.liveWindowMs, now, skewMs) : "idle";
  // Only this bus is drawn. React Compiler keeps the array the same until something changes.
  const points = snapshot ? toMapPoints(snapshot.data, snapshot, now, skewMs).filter((point) => point.id === id) : [];
  const direction = compassPoint(bus?.heading);

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader back title={bus?.busId ?? "Bus"} subtitle={bus?.route} />
      {isPending ? (
        <View style={{ padding: 16 }}>
          <Skeleton height={320} radius={24} />
        </View>
      ) : isError ? (
        <View style={{ padding: 16 }}>
          <ErrorState title="Couldn't load the bus" onRetry={() => void refetch()} />
        </View>
      ) : !bus ? (
        <View style={{ padding: 16 }}>
          <EmptyState icon="bus-outline" title="Bus not found" description="This bus is no longer in service." />
        </View>
      ) : (
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          {freshness === "idle" ? (
            <Card style={{ gap: 6 }}>
              <Text variant="bodyStrong">This bus is not running now</Text>
              <Text muted>Its position shows here as soon as the bus staff start sharing it.</Text>
            </Card>
          ) : (
            <View style={{ flex: 1 }}>
              <BusMap points={points} selectedId={bus.id} follow={follow} onStopFollowing={() => setFollow(false)} />
              <Pressable
                onPress={() => setFollow((value) => !value)}
                accessibilityRole="switch"
                accessibilityState={{ checked: follow }}
                accessibilityLabel="Follow this bus"
                style={{
                  position: "absolute",
                  right: 12,
                  top: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: radius.full,
                  backgroundColor: follow ? colors.primary : colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Ionicons name="navigate" size={16} color={follow ? colors.primaryForeground : colors.primary} />
                <Text variant="label" color={follow ? colors.primaryForeground : colors.primary}>
                  Follow
                </Text>
              </Pressable>
            </View>
          )}

          <BusCard bus={bus} freshness={freshness} nowMs={now} skewMs={skewMs} />
          {freshness === "live" && direction && (
            <Text variant="caption" muted>
              Heading {direction}
            </Text>
          )}
          {freshness === "stale" && (
            <Text variant="caption" muted>
              No position for a while. The bus may be out of signal; the last known place is shown.
            </Text>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
