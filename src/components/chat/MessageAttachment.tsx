import { useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { DocumentCard } from "./DocumentCard";
import { MediaViewer } from "./MediaViewer";
import { useChatFileActions, type DownloadableFile } from "@/hooks/chatFiles";
import { formatFileSize } from "@/lib/chat/upload";

const MEDIA_WIDTH = 220;

export function MessageAttachment({ message, mine }: { message: DownloadableFile; mine: boolean }) {
  const { colors, radius } = useTheme();
  const [broken, setBroken] = useState(false);
  const [viewing, setViewing] = useState(false);
  const actions = useChatFileActions();
  const { fileUrl, fileName, fileResourceType, fileSize } = message;
  if (!fileUrl) return null;
  const name = fileName ?? "file";

  if (fileResourceType === "image") {
    if (broken) {
      return (
        <View
          style={{
            width: MEDIA_WIDTH,
            height: 96,
            borderRadius: radius.xl,
            backgroundColor: colors.muted,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
          }}
        >
          <Ionicons name="image-outline" size={22} color={colors.mutedForeground} />
          <Text variant="caption" muted>
            Image unavailable
          </Text>
        </View>
      );
    }

    return (
      <>
        <Pressable onPress={() => setViewing(true)} accessibilityRole="imagebutton" accessibilityLabel={`Open image ${name}`}>
          <Image
            source={{ uri: fileUrl }}
            onError={() => setBroken(true)}
            style={{ width: MEDIA_WIDTH, height: MEDIA_WIDTH * 0.75, borderRadius: radius.xl, backgroundColor: colors.muted }}
            resizeMode="cover"
          />
        </Pressable>

        <MediaViewer file={viewing ? message : null} saving={actions.busy !== null} onSave={actions.save} onClose={() => setViewing(false)} />
      </>
    );
  }

  if (fileResourceType === "video") {
    // Opens in the device's video player/browser. (An in-app player would need expo-video.)
    return (
      <Pressable
        onPress={() => void Linking.openURL(fileUrl)}
        accessibilityRole="button"
        accessibilityLabel={`Play video ${name}`}
        style={{
          width: MEDIA_WIDTH,
          height: MEDIA_WIDTH * 0.6,
          borderRadius: radius.xl,
          backgroundColor: "#0b1620",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
        }}
      >
        <View
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="play" size={24} color="#ffffff" />
        </View>
        <Text variant="caption" color="rgba(255,255,255,0.8)" numberOfLines={1} style={{ paddingHorizontal: 12 }}>
          {name}
          {fileSize ? ` · ${formatFileSize(fileSize)}` : ""}
        </Text>
      </Pressable>
    );
  }

  return <DocumentCard file={message} actions={actions} onPrimary={mine} style={{ width: 250 }} />;
}
