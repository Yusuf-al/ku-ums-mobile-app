import { useRef, useState } from "react";
import { Alert } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { chatApi } from "@/api/chat.api";
import { env } from "@/config/env";
import { chatKeys } from "@/hooks/chat";
import { chatFileSource } from "@/lib/chat/files";
import { forgetDownloadFolder, openFile, saveFile, type RemoteFile } from "@/lib/fileDownload";
import type { ChatFileKind, ChatMessage } from "@/types/chat";

const PAGE_SIZE = 30;

/** Photos and videos, or documents, shared in one chat. Newest first. */
export function useChatFiles(groupId: string, kind: ChatFileKind) {
  return useInfiniteQuery({
    queryKey: [...chatKeys.files(groupId), kind],
    queryFn: ({ pageParam, signal }) => chatApi.getFiles(groupId, { kind, cursor: pageParam, limit: PAGE_SIZE }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(groupId),
  });
}

/** A listed file, or the file of a message in the chat room. */
export type DownloadableFile = Pick<ChatMessage, "id" | "fileUrl" | "fileName" | "fileMimeType" | "fileSize" | "fileResourceType">;

const toRemote = (file: DownloadableFile): RemoteFile => ({
  group: "chat",
  id: file.id,
  name: file.fileName ?? "file",
  mimeType: file.fileMimeType ?? "application/octet-stream",
  size: file.fileSize,
  ...chatFileSource(file, env.apiBaseUrl),
});

/** Open or save a chat file, one at a time. `busy` shows which button is working. */
export function useChatFileActions() {
  const [busy, setBusy] = useState<{ id: string; action: "open" | "save" } | null>(null);
  const running = useRef(false);

  const run = async (file: DownloadableFile, action: "open" | "save", work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy({ id: file.id, action });
    try {
      await work();
    } catch (error) {
      Alert.alert(
        action === "open" ? "Couldn't open the file" : "Couldn't download the file",
        error instanceof Error && error.message ? error.message : "Please check your connection and try again."
      );
    } finally {
      running.current = false;
      setBusy(null);
    }
  };

  const open = (file: DownloadableFile) => void run(file, "open", () => openFile(toRemote(file)));

  const save = (file: DownloadableFile, askFolder = false) =>
    void run(file, "save", async () => {
      const result = await saveFile(toRemote(file), { askFolder });
      if (result.kind !== "saved") return;
      Alert.alert("Downloaded", `${file.fileName ?? "The file"} was saved to "${result.folder}".`, [
        { text: "OK", style: "cancel" },
        { text: "Open", onPress: () => void result.open().catch(() => Alert.alert("Couldn't open the file", "No app on this phone can open it.")) },
        { text: "Change folder", onPress: () => void forgetDownloadFolder().then(() => save(file, true)) },
      ]);
    });

  return { busy, open, save };
}
