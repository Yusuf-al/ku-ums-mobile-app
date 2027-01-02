import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { DocumentCard } from "@/components/chat/DocumentCard";
import { MediaViewer } from "@/components/chat/MediaViewer";
import { EmptyState, ErrorState, Segmented, Text } from "@/components/ui";
import { useChatCourses, useChatGroupByCourse } from "@/hooks/chat";
import { useChatFileActions, useChatFiles } from "@/hooks/chatFiles";
import { photoThumbnail } from "@/lib/chat/files";
import { chatDayLabel } from "@/lib/chat/time";
import { useTheme } from "@/theme/ThemeProvider";
import type { ChatFile, ChatFileKind } from "@/types/chat";

const COLUMNS = 3;
const GAP = 4;
const SIDE = 12;

function MediaTile({ file, size, onPress }: { file: ChatFile; size: number; onPress: () => void }) {
  const { colors, radius } = useTheme();
  // The small version first, then the original, then an icon
  const [attempt, setAttempt] = useState(0);
  const video = file.fileResourceType === "video";
  const uri = attempt === 0 ? photoThumbnail(file.fileUrl) : file.fileUrl;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={`Open ${video ? "video" : "photo"} ${file.fileName ?? ""} from ${file.sender.user.name}`}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: radius.md,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: video ? "#0b1620" : colors.muted,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {video ? (
        <Ionicons name="play-circle" size={38} color="#ffffff" />
      ) : attempt > 1 ? (
        <Ionicons name="image-outline" size={26} color={colors.mutedForeground} />
      ) : (
        <Image key={uri} source={{ uri }} onError={() => setAttempt(attempt + 1)} style={{ width: size, height: size }} resizeMode="cover" />
      )}
    </Pressable>
  );
}

/** Everything shared in one course chat: photos and videos, or documents. */
export default function ChatFilesScreen() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  const group = useChatGroupByCourse(courseId);
  const course = useChatCourses().data.find((c) => c.id === courseId);

  const [kind, setKind] = useState<ChatFileKind>("media");
  const [viewing, setViewing] = useState<ChatFile | null>(null);
  const [pulling, setPulling] = useState(false);
  const actions = useChatFileActions();
  const query = useChatFiles(group.data?.id ?? "", kind);
  const files = useMemo(() => query.data?.pages.flatMap((page) => page.files) ?? [], [query.data]);

  const media = kind === "media";
  const tile = Math.floor((width - SIDE * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const failed = group.isError || (query.isError && !query.data);

  const retry = () => void (group.isError ? group.refetch() : query.refetch());
  const refresh = async () => {
    setPulling(true);
    await query.refetch();
    setPulling(false);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatHeader
        title="Media and files"
        subtitle={course ? `${course.code} · ${course.title}` : group.data?.name}
        backLabel="Back to chat"
        onBack={() => (router.canGoBack() ? router.back() : router.replace(`/chat/${courseId}` as never))}
      />

      <View style={{ padding: SIDE }}>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "media", label: "Photos and videos" },
            { value: "document", label: "Documents" },
          ]}
        />
      </View>

      {failed ? (
        <View style={{ padding: SIDE }}>
          <ErrorState title="Couldn't load the files" message={(group.error ?? query.error)?.message} onRetry={retry} />
        </View>
      ) : query.isPending ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          // The number of columns can only change with a new list
          key={kind}
          data={files}
          keyExtractor={(file) => file.id}
          numColumns={media ? COLUMNS : 1}
          columnWrapperStyle={media ? { gap: GAP } : undefined}
          contentContainerStyle={{ paddingHorizontal: SIDE, paddingBottom: 24, gap: media ? GAP : 10 }}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} tintColor={colors.primary} colors={[colors.primary]} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) void query.fetchNextPage();
          }}
          ListEmptyComponent={
            <EmptyState
              icon={media ? "images-outline" : "document-text-outline"}
              title={media ? "No photos or videos yet" : "No documents yet"}
              description={media ? "Photos and videos shared in this chat appear here." : "PDF, Word, Excel and ZIP files shared in this chat appear here."}
            />
          }
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={{ paddingVertical: 12 }} />
            ) : query.isFetchNextPageError ? (
              <Pressable onPress={() => void query.fetchNextPage()} accessibilityRole="button" style={{ padding: 14 }}>
                <Text align="center" color={colors.primary}>
                  Couldn’t load more. Tap to try again.
                </Text>
              </Pressable>
            ) : undefined
          }
          renderItem={({ item }) =>
            media ? (
              <MediaTile file={item} size={tile} onPress={() => setViewing(item)} />
            ) : (
              <DocumentCard file={item} actions={actions} detail={`${item.sender.user.name} · ${chatDayLabel(item.createdAt)}`} />
            )
          }
        />
      )}

      <MediaViewer file={viewing} saving={actions.busy?.id === viewing?.id && actions.busy !== null} onSave={actions.save} onClose={() => setViewing(null)} />
    </SafeAreaView>
  );
}
