import { useState } from "react";
import { Image, Linking, Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { extOf, formatFileSize } from "@/lib/chat/upload";
import type { ChatMessage } from "@/types/chat";

type AttachmentFields = Pick<ChatMessage, "fileUrl" | "fileName" | "fileMimeType" | "fileSize" | "fileResourceType">;
type IconName = React.ComponentProps<typeof Ionicons>["name"];

const MEDIA_WIDTH = 220;

function iconFor(name: string): IconName {
  const ext = extOf(name);
  if (ext === "zip") return "archive-outline";
  if (ext === "xls" || ext === "xlsx") return "grid-outline";
  if (ext === "pdf" || ext === "doc" || ext === "docx") return "document-text-outline";
  return "document-outline";
}

/** Cloudinary: fl_attachment makes the link download with the original file name. */
function downloadUrl(url: string, fileName: string) {
  if (!url.includes("/upload/")) return url;
  const safe = encodeURIComponent(fileName.replace(/\.[^.]+$/, "").replace(/[,/]/g, "_"));
  return url.replace("/upload/", `/upload/fl_attachment:${safe}/`);
}

export function MessageAttachment({ message, mine }: { message: AttachmentFields; mine: boolean }) {
  const { colors, radius } = useTheme();
  const [broken, setBroken] = useState(false);
  const [viewing, setViewing] = useState(false);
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

        <Modal visible={viewing} transparent animationType="fade" onRequestClose={() => setViewing(false)}>
          <Pressable
            onPress={() => setViewing(false)}
            accessibilityLabel="Close image"
            style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center" }}
          >
            <Image source={{ uri: fileUrl }} style={{ width: "100%", height: "80%" }} resizeMode="contain" />
            <View style={{ position: "absolute", top: 54, right: 20, flexDirection: "row", gap: 18 }}>
              <Pressable onPress={() => void Linking.openURL(downloadUrl(fileUrl, name))} hitSlop={12} accessibilityLabel="Download image">
                <Ionicons name="download-outline" size={26} color="#ffffff" />
              </Pressable>
              <Pressable onPress={() => setViewing(false)} hitSlop={12} accessibilityLabel="Close">
                <Ionicons name="close" size={28} color="#ffffff" />
              </Pressable>
            </View>
          </Pressable>
        </Modal>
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

  return (
    <Pressable
      onPress={() => void Linking.openURL(downloadUrl(fileUrl, name))}
      accessibilityRole="button"
      accessibilityLabel={`Download ${name}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        width: 240,
        padding: 10,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: mine ? "rgba(255,255,255,0.3)" : colors.border,
        backgroundColor: mine ? "rgba(255,255,255,0.15)" : colors.secondary,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.lg,
          backgroundColor: mine ? "rgba(255,255,255,0.2)" : colors.card,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={iconFor(name)} size={22} color={mine ? "#ffffff" : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1} color={mine ? "#ffffff" : colors.ink}>
          {name}
        </Text>
        <Text variant="caption" color={mine ? "rgba(255,255,255,0.75)" : colors.mutedForeground}>
          {fileSize ? formatFileSize(fileSize) : "Document"}
        </Text>
      </View>
      <Ionicons name="download-outline" size={18} color={mine ? "rgba(255,255,255,0.85)" : colors.primary} />
    </Pressable>
  );
}
