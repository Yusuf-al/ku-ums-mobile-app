import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { env } from "@/config/env";
import { useMyLocation } from "@/hooks/useMyLocation";
import { buildMapHtml, buildMeScript, buildPointsScript, SHOW_ALL_SCRIPT, SHOW_ME_SCRIPT } from "@/lib/bus/mapHtml";
import type { MapPoint } from "@/lib/bus/rules";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui";

interface Props {
  points: MapPoint[];
  /** The bus to centre on. */
  selectedId?: string | null;
  /** Keep the selected bus in the middle while it moves. */
  follow?: boolean;
  /** The user moved the map away from the bus. */
  onStopFollowing?: () => void;
}

function MapButton({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.muted : colors.card,
        borderWidth: 1,
        borderColor: colors.border,
      })}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
}

/** OpenStreetMap asks apps to send a Referer, so the page has an https origin. */
const BASE_URL = env.webPortalUrl ? new URL(env.webPortalUrl).origin : "https://ku-ums-frontend.netlify.app";

export function BusMap({ points, selectedId = null, follow = false, onStopFollowing }: Props) {
  const { colors, radius } = useTheme();
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const html = useMemo(() => buildMapHtml(), []);
  const { location, request } = useMyLocation();

  useEffect(() => {
    if (!ready) return;
    web.current?.injectJavaScript(buildPointsScript(points, selectedId, follow));
  }, [ready, points, selectedId, follow]);

  useEffect(() => {
    if (ready) web.current?.injectJavaScript(buildMeScript(location));
  }, [ready, location]);

  const showMe = async () => {
    if (!(await request())) return;
    onStopFollowing?.();
    web.current?.injectJavaScript(SHOW_ME_SCRIPT);
  };

  const showAll = () => {
    onStopFollowing?.();
    web.current?.injectJavaScript(SHOW_ALL_SCRIPT);
  };

  const onMessage = (event: WebViewMessageEvent) => {
    if (event.nativeEvent.data === "ready") setReady(true);
    if (event.nativeEvent.data === "error") setFailed(true);
    if (event.nativeEvent.data === "moved") onStopFollowing?.();
  };

  return (
    <View style={{ flex: 1, minHeight: 240, borderRadius: radius["2xl"], overflow: "hidden", backgroundColor: colors.muted }}>
      {/* The package types make the props `never` unless the generic is given */}
      <WebView<object>
        ref={web}
        originWhitelist={["https://*", "about:blank"]}
        source={{ html, baseUrl: BASE_URL }}
        onMessage={onMessage}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        // The map never navigates: links in the attribution stay where they are
        onShouldStartLoadWithRequest={(request) => request.url === "about:blank" || request.url.startsWith(BASE_URL)}
        javaScriptEnabled
        domStorageEnabled={false}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        scrollEnabled={false}
        overScrollMode="never"
        style={{ flex: 1, backgroundColor: colors.muted }}
      />
      {ready && !failed && (
        <View style={{ position: "absolute", right: 12, bottom: 28, gap: 8 }}>
          <MapButton icon="scan-outline" label="Show the buses and me" onPress={showAll} />
          <MapButton icon="locate" label="Show my location" onPress={() => void showMe()} />
        </View>
      )}
      {failed && (
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.muted }}>
          <Text variant="bodyStrong" align="center">
            The map could not load
          </Text>
          <Text muted align="center">
            Check your internet connection. The list still shows where each bus was last seen.
          </Text>
        </View>
      )}
    </View>
  );
}
