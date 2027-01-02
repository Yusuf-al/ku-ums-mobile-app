import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Sheet } from "@/components/chat/ChatSheets";
import { Button, Card, Screen, ScreenHeader, SectionHeader, Segmented, SettingRow, Text } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { syncPushSettings, usePushStatus } from "@/hooks/push";
import { setPreferences, usePreferences, type ColorMode } from "@/lib/preferences";
import { previewTone, type PushStatus } from "@/lib/push";
import { ALERT_KINDS, toneLabel, TONES, type AlertKind, type AlertSource, type Tone } from "@/lib/tones";
import { ACCENT_OPTIONS } from "@/theme/accents";
import { useTheme } from "@/theme/ThemeProvider";

const MODES: { value: ColorMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Same as phone" },
];

const STATUS_TEXT: Partial<Record<PushStatus, string>> = {
  denied: "Alerts are blocked in your phone's settings, so nothing can ring.",
  unavailable: "This version of the app can't receive alerts. You still see them in the app.",
  failed: "Your alert settings could not be saved on the server yet.",
};

/** Names of chosen tones are saved with a key per source */
const KEYS = {
  message: { sound: "messageSound", tone: "messageTone", title: "Message ringtone" },
  alert: { sound: "alertSound", tone: "alertTone", title: "Notification ringtone" },
} as const;

function AccentPicker() {
  const { colors } = useTheme();
  const { accent } = usePreferences();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {ACCENT_OPTIONS.map((option) => {
        const selected = option.id === accent;
        return (
          <Pressable
            key={option.id}
            onPress={() => setPreferences({ accent: option.id })}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            style={{ alignItems: "center", gap: 6, flex: 1 }}
          >
            <View style={{ padding: 3, borderRadius: 26, borderWidth: 2, borderColor: selected ? option.swatch : "transparent" }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: option.swatch, alignItems: "center", justifyContent: "center" }}>
                {selected && <Ionicons name="checkmark" size={22} color="#ffffff" />}
              </View>
            </View>
            <Text variant="caption" color={selected ? colors.ink : colors.mutedForeground}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ToneSheet({ source, onClose }: { source: AlertSource | null; onClose: () => void }) {
  const { colors } = useTheme();
  const prefs = usePreferences();
  const keys = source ? KEYS[source] : null;
  const current: Tone | null = keys && prefs[keys.sound] ? prefs[keys.tone] : null;

  const pick = (tone: Tone | null) => {
    if (!source || !keys) return;
    setPreferences(tone ? { [keys.sound]: true, [keys.tone]: tone } : { [keys.sound]: false });
    void previewTone(source, tone, prefs.vibrate);
  };

  return (
    <Sheet visible={source !== null} onClose={onClose} title={keys?.title}>
      {[...TONES, { id: null, label: "None" }].map((tone) => {
        const selected = tone.id === current;
        return (
          <Pressable
            key={tone.label}
            onPress={() => pick(tone.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}
          >
            <Ionicons name={tone.id ? "musical-notes-outline" : "volume-mute-outline"} size={20} color={colors.mutedForeground} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>
              {tone.label}
            </Text>
            <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? colors.primary : colors.mutedForeground} />
          </Pressable>
        );
      })}
      <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
        <Button label="Done" onPress={onClose} />
      </View>
    </Sheet>
  );
}

/** For students and teachers. Theme colours are for students only. */
export default function SettingsScreen() {
  const { role } = useAuth();
  const { colors, radius } = useTheme();
  const prefs = usePreferences();
  const status = usePushStatus();
  const [toneFor, setToneFor] = useState<AlertSource | null>(null);

  const isStudent = role === "STUDENT";
  const kinds = ALERT_KINDS.filter((kind) => isStudent || !["RESULTS", "EXAMS"].includes(kind.id));
  const warning = STATUS_TEXT[status];

  const setKind = (kind: AlertKind, on: boolean) =>
    setPreferences({ mutedKinds: on ? prefs.mutedKinds.filter((id) => id !== kind) : [...prefs.mutedKinds, kind] });

  return (
    <Screen edges={["top", "bottom"]} header={<ScreenHeader back title="Settings" />}>
      <View style={{ gap: 8 }}>
        <SectionHeader title="Appearance" />
        <Card style={{ gap: 16 }}>
          <Segmented options={MODES} value={prefs.colorMode} onChange={(colorMode) => setPreferences({ colorMode })} />
          {isStudent && (
            <>
              <Text variant="label">Theme colour</Text>
              <AccentPicker />
            </>
          )}
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeader title="Sounds" />
        {!!warning && (
          <View accessibilityRole="alert" style={{ gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.warning.bg }}>
            <Text color={colors.status.warning.fg}>{warning}</Text>
            {status === "denied" && <Button size="sm" label="Open phone settings" icon="settings-outline" onPress={() => void Linking.openSettings()} />}
            {status === "failed" && <Button size="sm" label="Try again" icon="refresh-outline" onPress={() => void syncPushSettings()} />}
          </View>
        )}
        <Card style={{ paddingVertical: 0 }}>
          <SettingRow icon="chatbubble-outline" label="Message sound" value={prefs.messageSound} onValueChange={(messageSound) => setPreferences({ messageSound })} />
          <SettingRow
            icon="musical-notes-outline"
            label="Message ringtone"
            caption={prefs.messageSound ? toneLabel(prefs.messageTone) : "None"}
            onPress={() => setToneFor("message")}
          />
          <SettingRow icon="notifications-outline" label="Notification sound" value={prefs.alertSound} onValueChange={(alertSound) => setPreferences({ alertSound })} />
          <SettingRow
            icon="musical-note-outline"
            label="Notification ringtone"
            caption={prefs.alertSound ? toneLabel(prefs.alertTone) : "None"}
            onPress={() => setToneFor("alert")}
          />
          <SettingRow icon="phone-portrait-outline" label="Vibrate" value={prefs.vibrate} onValueChange={(vibrate) => setPreferences({ vibrate })} last />
        </Card>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeader title="Alerts on this phone" />
        <Card style={{ paddingVertical: 0 }}>
          {kinds.map((kind, i) => (
            <SettingRow
              key={kind.id}
              icon={kind.icon}
              label={kind.label}
              value={!prefs.mutedKinds.includes(kind.id)}
              onValueChange={(on) => setKind(kind.id, on)}
              last={i === kinds.length - 1}
            />
          ))}
        </Card>
        <Text variant="caption" muted>
          What you switch off still appears in the app. To mute one chat, tap the bell inside that chat.
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeader title="Account" />
        <Card style={{ paddingVertical: 0 }}>
          <SettingRow icon="key-outline" label="Change password" onPress={() => router.push("/change-password" as never)} last />
        </Card>
      </View>

      <ToneSheet source={toneFor} onClose={() => setToneFor(null)} />
    </Screen>
  );
}
