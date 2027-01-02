import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { extOf, formatFileSize } from "@/lib/chat/upload";
import type { useChatFileActions, DownloadableFile } from "@/hooks/chatFiles";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function iconFor(name: string): IconName {
  const ext = extOf(name);
  if (ext === "zip") return "archive-outline";
  if (ext === "xls" || ext === "xlsx") return "grid-outline";
  if (ext === "pdf" || ext === "doc" || ext === "docx") return "document-text-outline";
  return "document-outline";
}

interface DocumentCardProps {
  file: DownloadableFile;
  actions: ReturnType<typeof useChatFileActions>;
  /** White on the blue bubble of the user's own message. */
  onPrimary?: boolean;
  /** Extra line, e.g. who shared it and when. */
  detail?: string;
  style?: StyleProp<ViewStyle>;
}

/** Tap the card to open the file, tap the arrow to save it on the phone. */
export function DocumentCard({ file, actions, onPrimary = false, detail, style }: DocumentCardProps) {
  const { colors, radius } = useTheme();
  const name = file.fileName ?? "file";
  const busy = actions.busy?.id === file.id ? actions.busy.action : null;
  const size = file.fileSize ? formatFileSize(file.fileSize) : "Document";
  const faint = onPrimary ? "rgba(255,255,255,0.75)" : colors.mutedForeground;
  const tint = onPrimary ? "#ffffff" : colors.primary;

  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          borderRadius: radius.xl,
          borderWidth: 1,
          borderColor: onPrimary ? "rgba(255,255,255,0.3)" : colors.border,
          backgroundColor: onPrimary ? "rgba(255,255,255,0.15)" : colors.secondary,
        },
        style,
      ]}
    >
      <Pressable
        onPress={() => actions.open(file)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${name}`}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, opacity: pressed ? 0.7 : 1 })}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.lg,
            backgroundColor: onPrimary ? "rgba(255,255,255,0.2)" : colors.card,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {busy === "open" ? <ActivityIndicator size="small" color={tint} /> : <Ionicons name={iconFor(name)} size={22} color={tint} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1} ellipsizeMode="middle" color={onPrimary ? "#ffffff" : colors.ink}>
            {name}
          </Text>
          <Text variant="caption" numberOfLines={1} color={faint}>
            {busy === "open" ? "Opening…" : busy === "save" ? "Downloading…" : size}
          </Text>
          {!!detail && (
            <Text variant="caption" numberOfLines={1} color={faint}>
              {detail}
            </Text>
          )}
        </View>
      </Pressable>

      <Pressable
        onPress={() => actions.save(file)}
        accessibilityRole="button"
        accessibilityLabel={`Download ${name}`}
        style={({ pressed }) => ({ width: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
      >
        {busy === "save" ? <ActivityIndicator size="small" color={tint} /> : <Ionicons name="download-outline" size={20} color={tint} />}
      </Pressable>
    </View>
  );
}
