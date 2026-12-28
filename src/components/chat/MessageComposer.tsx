import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import {
  CHAT_FILE_HINT,
  formatFileSize,
  getResourceType,
  normalizePickedName,
  uploadChatAttachment,
  validateChatFile,
  type PickedFile,
  type UploadHandle,
} from "@/lib/chat/upload";
import type { ChatAttachment, ChatMember, ChatMessage } from "@/types/chat";

interface MessageComposerProps {
  groupId: string;
  canSend: boolean;
  blockedReason: string;
  replyTo: ChatMessage | null;
  editing: ChatMessage | null;
  membersById: Map<string, ChatMember>;
  onCancelContext: () => void;
  onSubmit: (content: string, attachment?: ChatAttachment) => Promise<void>;
  onTyping: (isTyping: boolean) => void;
}

const MAX_LENGTH = 5000;

export function MessageComposer({
  groupId,
  canSend,
  blockedReason,
  replyTo,
  editing,
  membersById,
  onCancelContext,
  onSubmit,
  onTyping,
}: MessageComposerProps) {
  const { colors, radius } = useTheme();
  const [text, setText] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const uploadRef = useRef<UploadHandle | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Entering edit mode loads the message text. Adjusting state during render (rather than
  // in an effect) is React's recommended way to reset state when a prop changes.
  const [syncedEditId, setSyncedEditId] = useState<string | undefined>(undefined);
  if (editing?.id !== syncedEditId) {
    setSyncedEditId(editing?.id);
    if (editing) {
      setText(editing.content ?? "");
      setFile(null);
    }
  }

  const editingId = editing?.id;
  useEffect(() => {
    if (editingId) inputRef.current?.focus();
  }, [editingId]);

  const replyId = replyTo?.id;
  useEffect(() => {
    if (replyId) inputRef.current?.focus();
  }, [replyId]);

  // Cancel an in-flight upload and typing timer on unmount.
  useEffect(
    () => () => {
      uploadRef.current?.cancel();
      if (typingTimer.current) clearTimeout(typingTimer.current);
    },
    []
  );

  const stopTypingLater = () => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => onTyping(false), 2500);
  };

  const onChangeText = (value: string) => {
    setText(value);
    setError(null);
    if (value.trim()) {
      onTyping(true);
      stopTypingLater();
    } else {
      onTyping(false);
    }
  };

  const accept = (picked: PickedFile) => {
    const problem = validateChatFile(picked);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setFile({ ...picked, name: normalizePickedName(picked) });
  };

  const pickMedia = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo access in Settings to attach photos and videos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.85, // also makes iOS convert HEIC photos to JPEG
      allowsMultipleSelection: false,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    accept({
      uri: asset.uri,
      name: asset.fileName ?? asset.uri.split("/").pop() ?? "photo",
      size: asset.fileSize,
      mimeType: asset.mimeType,
    });
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    accept({ uri: asset.uri, name: asset.name, size: asset.size, mimeType: asset.mimeType });
  };

  const openAttachMenu = () =>
    Alert.alert("Attach a file", CHAT_FILE_HINT, [
      { text: "Photo or video", onPress: () => void pickMedia() },
      { text: "Document", onPress: () => void pickDocument() },
      { text: "Cancel", style: "cancel" },
    ]);

  const clearFile = () => {
    uploadRef.current?.cancel();
    uploadRef.current = null;
    setFile(null);
    setProgress(0);
  };

  const trimmed = text.trim();
  const canSubmit = canSend && !sending && (editing ? trimmed.length > 0 : trimmed.length > 0 || Boolean(file));

  const submit = async () => {
    if (!canSubmit) return;
    setSending(true);
    setError(null);
    onTyping(false);

    try {
      let attachment: ChatAttachment | undefined;
      if (file && !editing) {
        setProgress(0);
        uploadRef.current = uploadChatAttachment(groupId, file, setProgress);
        attachment = await uploadRef.current.promise;
      }
      await onSubmit(trimmed, attachment);
      setText("");
      setFile(null);
      setProgress(0);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof Error ? e.message : "Could not send. Try again.");
    } finally {
      uploadRef.current = null;
      setSending(false);
    }
  };

  if (!canSend) {
    return (
      <View
        accessibilityRole="alert"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          padding: 14,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.muted,
        }}
      >
        <Ionicons name="lock-closed-outline" size={18} color={colors.mutedForeground} />
        <Text muted style={{ flex: 1 }}>
          {blockedReason}
        </Text>
      </View>
    );
  }

  const contextBar = editing
    ? { icon: "create-outline" as const, title: "Editing message", body: editing.content ?? "" }
    : replyTo
      ? {
          icon: "arrow-undo-outline" as const,
          title: `Replying to ${replyTo.sender?.user?.name ?? membersById.get(replyTo.senderId)?.user?.name ?? "member"}`,
          body: replyTo.content?.trim() || (replyTo.type === "IMAGE" ? "📷 Photo" : `📎 ${replyTo.fileName ?? "File"}`),
        }
      : null;

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background }}>
      {contextBar && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingTop: 8 }}>
          <Ionicons name={contextBar.icon} size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="label" color={colors.secondaryForeground}>
              {contextBar.title}
            </Text>
            <Text variant="caption" muted numberOfLines={1}>
              {contextBar.body}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              onCancelContext();
              if (editing) setText("");
            }}
            hitSlop={10}
            accessibilityLabel="Cancel"
          >
            <Ionicons name="close" size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {file && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            margin: 10,
            marginBottom: 0,
            padding: 10,
            borderRadius: radius.xl,
            backgroundColor: colors.secondary,
          }}
        >
          <Ionicons
            name={getResourceType(file.name) === "image" ? "image-outline" : getResourceType(file.name) === "video" ? "videocam-outline" : "document-outline"}
            size={22}
            color={colors.primary}
          />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {file.name}
            </Text>
            <Text variant="caption" muted>
              {file.size ? formatFileSize(file.size) : "Ready to send"}
              {sending ? ` · Uploading ${progress}%` : ""}
            </Text>
            {sending && (
              <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 5, overflow: "hidden" }}>
                <View style={{ width: `${progress}%`, height: "100%", backgroundColor: colors.primary }} />
              </View>
            )}
          </View>
          <Pressable onPress={clearFile} hitSlop={10} accessibilityLabel="Remove attachment">
            <Ionicons name="close-circle" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>
      )}

      {!!error && (
        <Text variant="caption" color={colors.destructive} accessibilityRole="alert" style={{ paddingHorizontal: 14, paddingTop: 6 }}>
          {error}
        </Text>
      )}

      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10 }}>
        {!editing && (
          <Pressable
            onPress={openAttachMenu}
            disabled={sending}
            accessibilityRole="button"
            accessibilityLabel="Attach a file"
            style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.muted }}
          >
            <Ionicons name="attach" size={22} color={colors.mutedForeground} />
          </Pressable>
        )}

        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={onChangeText}
          placeholder={editing ? "Edit your message" : "Write a message"}
          placeholderTextColor={colors.mutedForeground}
          multiline
          maxLength={MAX_LENGTH}
          editable={!sending}
          accessibilityLabel="Message"
          style={{
            flex: 1,
            maxHeight: 120,
            minHeight: 42,
            paddingHorizontal: 14,
            paddingTop: 10,
            paddingBottom: 10,
            borderRadius: 21,
            borderWidth: 1,
            borderColor: colors.input,
            backgroundColor: colors.card,
            color: colors.foreground,
            fontFamily: fonts.body,
            fontSize: 15,
          }}
        />

        <Pressable
          onPress={() => void submit()}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={editing ? "Save edit" : "Send message"}
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: canSubmit ? colors.primary : colors.muted,
          }}
        >
          {sending ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Ionicons name={editing ? "checkmark" : "arrow-up"} size={22} color={canSubmit ? colors.primaryForeground : colors.mutedForeground} />
          )}
        </Pressable>
      </View>
    </View>
  );
}
