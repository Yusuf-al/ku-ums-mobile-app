import { useState } from "react";
import { Alert, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { mutedText, useMuteChat, useMutedChats } from "@/hooks/chatMute";
import { useTheme } from "@/theme/ThemeProvider";
import type { MuteDuration } from "@/types/chat";
import { Sheet } from "./ChatSheets";

const OPTIONS: { value: MuteDuration; label: string }[] = [
  { value: "8_HOURS", label: "For 8 hours" },
  { value: "1_WEEK", label: "For 1 week" },
  { value: "ALWAYS", label: "Always" },
];

/** The bell at the top of a chat: no sound and no alert for this chat only. */
export function MuteButton({ groupId }: { groupId: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const mutedUntil = useMutedChats().get(groupId);
  const mute = useMuteChat(groupId);

  const choose = (duration: MuteDuration | null) => {
    setOpen(false);
    mute.mutate(duration, { onError: (error) => Alert.alert("Not saved", error.message) });
  };
  const options = mutedUntil ? [{ value: null, label: "Unmute" }, ...OPTIONS] : OPTIONS;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={mute.isPending}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={mutedUntil ? `${mutedText(mutedUntil)}. Change` : "Mute this chat"}
        style={({ pressed }) => ({ padding: 6, opacity: pressed || mute.isPending ? 0.5 : 1 })}
      >
        <Ionicons name={mutedUntil ? "notifications-off-outline" : "notifications-outline"} size={22} color={mutedUntil ? colors.mutedForeground : colors.primary} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Mute this chat">
        <Text variant="caption" muted style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          {mutedUntil ? `${mutedText(mutedUntil)}.` : "You still get the messages, without an alert on your phones."}
        </Text>
        {options.map((option) => (
          <Pressable
            key={option.label}
            onPress={() => choose(option.value)}
            accessibilityRole="button"
            style={({ pressed }) => ({ paddingHorizontal: 20, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}
          >
            <Text variant="bodyStrong">{option.label}</Text>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
