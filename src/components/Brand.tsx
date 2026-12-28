import { Image, View } from "react-native";
import { Text } from "@/components/ui";

const LOGO = require("../../assets/ku-logo.png");
/** Logo artwork is 260x350. */
const LOGO_RATIO = 350 / 260;

/** Same wording as the web app's login page and dashboard footers. */
export const UNIVERSITY_NAME_EN = "Khulna University";
export const MOTTO = "Learn | Lead | Live";

export function KuLogo({ height = 64 }: { height?: number }) {
  return (
    <Image
      source={LOGO}
      accessibilityLabel="Khulna University logo"
      resizeMode="contain"
      style={{ height, width: height / LOGO_RATIO }}
    />
  );
}

/** Login header: logo, Bengali + English name and the motto, for use on the blue hero. */
export function BrandHeader() {
  return (
    <View style={{ alignItems: "center", marginTop: 6, gap: 6 }}>
      <View
        style={{
          backgroundColor: "#FDFDFD",
          borderRadius: 24,
          paddingVertical: 12,
          paddingHorizontal: 16,
          shadowColor: "#000",
          shadowOpacity: 0.15,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 4,
        }}
      >
        <KuLogo height={84} />
      </View>
      <Text variant="display" color="#ffffff" align="center">
        {UNIVERSITY_NAME_EN}
      </Text>
      <Text variant="caption" color="rgba(255,255,255,0.9)" align="center">
        {MOTTO}
      </Text>
    </View>
  );
}

/** Small footer for the Home screens, like the web dashboards' footer. */
export function BrandFooter({ portal }: { portal: "Student" | "Teacher" }) {
  return (
    <View style={{ alignItems: "center", gap: 6, paddingTop: 12, paddingBottom: 4 }}>
      <KuLogo height={36} />
      <Text variant="caption" muted align="center">
        © {new Date().getFullYear()} {UNIVERSITY_NAME_EN} · {portal} Portal
      </Text>
      <Text variant="caption" muted align="center">
        {MOTTO}
      </Text>
    </View>
  );
}
