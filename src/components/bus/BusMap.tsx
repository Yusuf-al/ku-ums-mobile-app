import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { env } from "@/config/env";
import { buildMapHtml, buildPointsScript } from "@/lib/bus/mapHtml";
import type { MapPoint } from "@/lib/bus/rules";
import { useTheme } from "@/theme/ThemeProvider";
import { Text } from "@/components/ui";

interface Props {
  points: MapPoint[];
  /** The bus to centre on. */
  selectedId?: string | null;
  /** Keep the selected bus in the middle while it moves. */
  follow?: boolean;
}

/** OpenStreetMap asks apps to send a Referer, so the page has an https origin. */
const BASE_URL = env.webPortalUrl ? new URL(env.webPortalUrl).origin : "https://ku-ums-frontend.netlify.app";

export function BusMap({ points, selectedId = null, follow = false }: Props) {
  const { colors, radius } = useTheme();
  const web = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const html = useMemo(() => buildMapHtml(), []);

  useEffect(() => {
    if (!ready) return;
    web.current?.injectJavaScript(buildPointsScript(points, selectedId, follow));
  }, [ready, points, selectedId, follow]);

  const onMessage = (event: WebViewMessageEvent) => {
    if (event.nativeEvent.data === "ready") setReady(true);
    if (event.nativeEvent.data === "error") setFailed(true);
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
