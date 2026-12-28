import { Image, View } from "react-native";
import { useState } from "react";
import { useTheme } from "@/theme/ThemeProvider";
import { getInitials } from "@/lib/format";
import { Text } from "./Text";

export function Avatar({ name, uri, size = 48 }: { name?: string | null; uri?: string | null; size?: number }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        accessibilityLabel={name ? `${name}'s photo` : "Profile photo"}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.muted }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.secondary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text variant="subheading" color={colors.secondaryForeground} style={{ fontSize: size * 0.36 }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}
