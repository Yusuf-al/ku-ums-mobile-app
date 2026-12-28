import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme/ThemeProvider";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function IconTile({
  icon,
  color,
  tint,
  size = 44,
}: {
  icon: IconName;
  color: string;
  tint: string;
  size?: number;
}) {
  const { radius } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.xl,
        backgroundColor: tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={size * 0.5} color={color} />
    </View>
  );
}
