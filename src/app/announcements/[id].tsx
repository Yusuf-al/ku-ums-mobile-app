import { useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { RichText } from "@/components/announcements/RichText";
import { useAnnouncement } from "@/hooks/announcements";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { formatIsoDateTime } from "@/lib/datetime";
import { ApiError } from "@/lib/http";
import { formatFileSize, getAudience, getAuthorLine } from "@/lib/announcements";
import { downloadAttachment, forgetDownloadFolder } from "@/lib/announcementDownload";
import type { AnnouncementAttachment } from "@/types/announcement";

export default function AnnouncementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const query = useAnnouncement(id);
  const { refreshing, onRefresh } = useRefresh(query);
  const data = query.data;
  const notFound = query.error instanceof ApiError && query.error.isNotFound;

  const saveFile = async (file: AnnouncementAttachment, askFolder = false): Promise<void> => {
    if (downloadingId) return;
    setDownloadingId(file.id);
    try {
      const result = await downloadAttachment(file, { askFolder });
      if (result.kind === "saved") {
        Alert.alert("Downloaded", `${file.fileName} was saved to "${result.folder}".`, [
          { text: "OK", style: "cancel" },
          { text: "Open", onPress: () => void result.open().catch(() => undefined) },
          {
            text: "Change folder",
            onPress: () => {
              void forgetDownloadFolder();
              setDownloadingId(null);
              void saveFile(file, true);
            },
          },
        ]);
      }
    } catch (error) {
      Alert.alert("Couldn't download the file", error instanceof Error && error.message ? error.message : "Please check your connection and try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Screen edges={["top", "bottom"]} header={<ScreenHeader back title="Announcement" />} onRefresh={onRefresh} refreshing={refreshing}>
      {query.isPending ? (
        <SkeletonList count={2} lines={5} />
      ) : notFound ? (
        <EmptyState icon="megaphone-outline" title="Announcement not available" description="It may have been withdrawn, or it is not meant for you." actionLabel="Go back" onAction={() => router.back()} />
      ) : query.isError || !data ? (
        <ErrorState title="Couldn't load this announcement" onRetry={() => void query.refetch()} />
      ) : (
        <>
          <View style={{ gap: 10 }}>
            <Text variant="title">{data.title}</Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              <Badge label={getAudience(data)} tone="info" />
            </View>
            <Text variant="caption" muted>
              {getAuthorLine(data)} · {formatIsoDateTime(data.publishedAt ?? data.createdAt)}
            </Text>
          </View>

          <Card>{data.content ? <RichText html={data.content} /> : <Text muted>{data.excerpt}</Text>}</Card>

          {data.attachments.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text variant="heading">Files</Text>
              {data.attachments.map((file) => (
                <Pressable
                  key={file.id}
                  disabled={!!downloadingId}
                  onPress={() => void saveFile(file)}
                  accessibilityRole="button"
                  accessibilityLabel={`Download ${file.fileName}`}
                >
                  <Card style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Ionicons name="document-text-outline" size={22} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {file.fileName}
                      </Text>
                      <Text variant="caption" muted>
                        {formatFileSize(file.fileSize)}
                      </Text>
                    </View>
                    {downloadingId === file.id ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Ionicons name="download-outline" size={20} color={colors.primary} />
                    )}
                  </Card>
                </Pressable>
              ))}
              {Platform.OS === "android" && (
                <Text variant="caption" muted>
                  {"The first time, you choose a folder for downloads (Android doesn't allow the Downloads folder itself, so make a folder inside it, such as \"KU UMS\"). After that, files save there directly."}
                </Text>
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
