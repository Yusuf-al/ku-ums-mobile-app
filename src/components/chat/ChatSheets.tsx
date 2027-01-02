import { Modal, Pressable, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatChatTime } from "@/lib/chat/time";
import { ROLE_LABEL } from "@/lib/chat/permission";
import type { ChatMember, ChatMessage } from "@/types/chat";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: "flex-end" }}>
        <Pressable
          onPress={() => undefined}
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: radius["3xl"],
            borderTopRightRadius: radius["3xl"],
            paddingTop: 10,
            paddingBottom: 28,
            maxHeight: "70%",
          }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 10 }} />
          {!!title && (
            <Text variant="heading" style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
              {title}
            </Text>
          )}
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface ActionsSheetProps {
  message: ChatMessage | null;
  mine: boolean;
  canReply: boolean;
  onClose: () => void;
  onReply: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onShowSeen: (message: ChatMessage) => void;
}

/** Long-press menu on a message: reply, edit (own text only) and who has seen it. */
export function MessageActionsSheet({ message, mine, canReply, onClose, onReply, onEdit, onShowSeen }: ActionsSheetProps) {
  const { colors } = useTheme();

  const actions: { label: string; icon: IconName; run: (m: ChatMessage) => void }[] = [];
  if (message && canReply) actions.push({ label: "Reply", icon: "arrow-undo-outline", run: onReply });
  if (message && mine && message.type === "TEXT") actions.push({ label: "Edit", icon: "create-outline", run: onEdit });
  if (message && mine) actions.push({ label: "Seen by", icon: "eye-outline", run: onShowSeen });

  return (
    <Sheet visible={Boolean(message)} onClose={onClose}>
      {actions.length === 0 ? (
        <Text muted style={{ padding: 20 }}>
          No actions available for this message.
        </Text>
      ) : (
        actions.map((action) => (
          <Pressable
            key={action.label}
            onPress={() => {
              if (message) action.run(message);
              onClose();
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingHorizontal: 20,
              paddingVertical: 14,
              backgroundColor: pressed ? colors.muted : "transparent",
            })}
          >
            <Ionicons name={action.icon} size={22} color={colors.primary} />
            <Text variant="bodyStrong">{action.label}</Text>
          </Pressable>
        ))
      )}
    </Sheet>
  );
}

/** Lists who has seen a message and when. */
export function SeenBySheet({
  message,
  membersById,
  onClose,
}: {
  message: ChatMessage | null;
  membersById: Map<string, ChatMember>;
  onClose: () => void;
}) {
  const receipts = (message?.readReceipts ?? []).filter((r) => r.memberId !== message?.senderId);

  return (
    <Sheet visible={Boolean(message)} onClose={onClose} title={receipts.length ? `Seen by ${receipts.length}` : "Not seen yet"}>
      <ScrollView>
        {receipts.length === 0 ? (
          <Text muted style={{ paddingHorizontal: 20, paddingVertical: 8 }}>
            Nobody has seen this message yet.
          </Text>
        ) : (
          receipts.map((receipt) => {
            const member = membersById.get(receipt.memberId);
            return (
              <View key={receipt.memberId} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 8 }}>
                <Avatar name={member?.user.name} uri={member?.user.profileImage} size={38} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{member?.user.name ?? "Former member"}</Text>
                  {!!member && (
                    <Text variant="caption" muted>
                      {ROLE_LABEL[member.role]}
                    </Text>
                  )}
                </View>
                <Text variant="caption" muted>
                  {formatChatTime(receipt.seenAt)}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </Sheet>
  );
}
