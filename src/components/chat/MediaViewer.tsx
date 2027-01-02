import { ActivityIndicator, Image, Linking, Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import type { DownloadableFile } from "@/hooks/chatFiles";

interface MediaViewerProps {
  file: DownloadableFile | null;
  saving: boolean;
  onSave: (file: DownloadableFile) => void;
  onClose: () => void;
}

/** One photo or video on a full, dark screen, with its download button. */
export function MediaViewer({ file, saving, onSave, onClose }: MediaViewerProps) {
  const url = file?.fileUrl;

  return (
    <Modal visible={Boolean(url)} transparent animationType="fade" onRequestClose={onClose}>
      {file && url && (
        <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center" }}>
          {file.fileResourceType === "video" ? (
            // Opens in the phone's video player or browser. (An in-app player would need expo-video.)
            <Pressable
              onPress={() => void Linking.openURL(url)}
              accessibilityRole="button"
              accessibilityLabel={`Play video ${file.fileName ?? ""}`}
              style={{ alignSelf: "center", alignItems: "center", gap: 12, padding: 24 }}
            >
              <Ionicons name="play-circle" size={84} color="#ffffff" />
              <Text color="#ffffff" align="center" numberOfLines={2}>
                {file.fileName}
              </Text>
            </Pressable>
          ) : (
            <Image source={{ uri: url }} style={{ width: "100%", height: "80%" }} resizeMode="contain" />
          )}

          <View style={{ position: "absolute", top: 54, right: 20, flexDirection: "row", gap: 18 }}>
            {saving ? (
              <ActivityIndicator color="#ffffff" accessibilityLabel="Downloading" />
            ) : (
              <Pressable onPress={() => onSave(file)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Download">
                <Ionicons name="download-outline" size={26} color="#ffffff" />
              </Pressable>
            )}
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={28} color="#ffffff" />
            </Pressable>
          </View>
        </Pressable>
      )}
    </Modal>
  );
}
