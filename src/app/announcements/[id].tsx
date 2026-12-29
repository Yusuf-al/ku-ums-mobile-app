import { Linking, Pressable, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { RichText } from "@/components/announcements/RichText";
import { useAnnouncement } from "@/hooks/announcements";
import { useRefresh } from "@/hooks/useRefresh";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";
import { env } from "@/config/env";
import { formatIsoDateTime } from "@/lib/datetime";
import { ApiError } from "@/lib/http";
import { formatFileSize, getAudience, getAuthorLine, webAnnouncementUrl } from "@/lib/announcements";

export default function AnnouncementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { role } = useAuth();
  const query = useAnnouncement(id);
  const { refreshing, onRefresh } = useRefresh(query);
  const data = query.data;
  const notFound = query.error instanceof ApiError && query.error.isNotFound;
  const webUrl = role === "STUDENT" || role === "TEACHER" ? webAnnouncementUrl(env.webPortalUrl, role, id) : null;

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
                  disabled={!webUrl}
                  onPress={() => webUrl && void Linking.openURL(webUrl).catch(() => undefined)}
                  accessibilityRole="link"
                  accessibilityLabel={`${file.fileName}, open on the web portal to download`}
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
                    {webUrl && <Ionicons name="open-outline" size={18} color={colors.mutedForeground} />}
                  </Card>
                </Pressable>
              ))}
              <Text variant="caption" muted>
                Files open on the web portal, where you can download them.
              </Text>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
