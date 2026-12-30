import { Image, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { ageLabel, FRESHNESS_LABEL, positionAgeMs, speedKmh } from "@/lib/bus/rules";
import type { BusFreshness, PublicBus } from "@/types/bus";
import type { StatusTone } from "@/theme/tokens";

const busPin = require("../../../assets/bus/bus-pin.png");

const TONE: Record<BusFreshness, StatusTone> = { live: "success", stale: "warning", idle: "neutral" };

interface Props {
  bus: PublicBus;
  freshness: BusFreshness;
  nowMs: number;
  skewMs: number;
  onPress?: () => void;
}

/** What the passengers need: which bus, where it goes, and whether the position can be trusted. */
export function BusCard({ bus, freshness, nowMs, skewMs, onPress }: Props) {
  const { colors } = useTheme();
  const speed = freshness === "live" ? speedKmh(bus.speed) : null;
  const seen = freshness === "idle" ? null : ageLabel(positionAgeMs(bus.updatedAt, nowMs, skewMs));

  return (
    <Card onPress={onPress} accessibilityLabel={`${bus.busId}, ${FRESHNESS_LABEL[freshness]}`} style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Image source={busPin} style={{ width: 38, height: 38, opacity: freshness === "idle" ? 0.45 : 1 }} accessible={false} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{bus.busId}</Text>
          <Text variant="caption" muted numberOfLines={1}>
            {bus.registrationNumber}
          </Text>
        </View>
        <Badge label={FRESHNESS_LABEL[freshness]} tone={TONE[freshness]} dot />
        {onPress && <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />}
      </View>
      <Text numberOfLines={3}>{bus.route}</Text>
      {(seen || speed !== null) && (
        <Text variant="caption" muted>
          {[seen && `Updated ${seen}`, speed !== null && `${speed} km/h`].filter(Boolean).join(" · ")}
        </Text>
      )}
    </Card>
  );
}
