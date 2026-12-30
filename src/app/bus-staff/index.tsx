import { useState } from "react";
import { Alert, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useBusStaff } from "@/context/BusStaffContext";
import { useBusSharing } from "@/hooks/useBusSharing";
import { useNow } from "@/hooks/useNow";
import { ageLabel, DEVICE_STATUS_COPY, speedKmh } from "@/lib/bus/rules";
import { useTheme } from "@/theme/ThemeProvider";
import { Badge, Button, Card, Screen, ScreenHeader, Text } from "@/components/ui";

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 4 }}>
      <Text muted>{label}</Text>
      <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

/** The phone waits for the transport office to approve it. */
function WaitingForApproval() {
  const { bus, checkApproval, signOut } = useBusStaff();
  const { colors } = useTheme();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const copy = DEVICE_STATUS_COPY.PENDING_APPROVAL;

  const check = async () => {
    setChecking(true);
    setMessage(null);
    try {
      const approved = await checkApproval();
      if (!approved) setMessage("Not approved yet.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not check. Try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen header={<ScreenHeader title="Bus staff" subtitle={bus?.busId} />} edges={["top", "bottom"]}>
      <Card style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}>
        <Ionicons name="hourglass-outline" size={44} color={colors.primary} />
        <Text variant="heading" align="center">
          {copy.title}
        </Text>
        <Text muted align="center">
          {copy.body}
        </Text>
        {!!message && (
          <Text variant="label" color={colors.status.warning.fg} align="center">
            {message}
          </Text>
        )}
      </Card>
      <Button label="Check again" icon="refresh-outline" onPress={check} loading={checking} />
      <Button label="Back to sign in" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

/** Start and stop sharing the bus position. */
function Sharing() {
  const { bus, signOut } = useBusStaff();
  const { colors } = useTheme();
  const sharing = useBusSharing();
  const now = useNow(1_000).getTime();
  const on = sharing.phase === "sharing";
  const busy = sharing.phase === "starting" || sharing.phase === "stopping";

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "The bus stops sharing its location. Sign in again with the passkey to start.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  const speed = speedKmh(sharing.fix?.speed);

  return (
    <Screen header={<ScreenHeader title={bus?.busId ?? "Bus"} subtitle={bus?.route} />} edges={["top", "bottom"]}>
      <Card style={{ gap: 12, alignItems: "center", paddingVertical: 24 }}>
        <Ionicons name={on ? "radio" : "radio-outline"} size={48} color={on ? colors.status.success.fg : colors.mutedForeground} />
        <Badge label={on ? "Sharing live" : sharing.phase === "starting" ? "Starting..." : "Not sharing"} tone={on ? "success" : "neutral"} dot />
        <Text muted align="center">
          {on
            ? sharing.background
              ? "Students and teachers can see this bus on the map. You can lock the phone or use other apps. Closing the app from the recent apps list stops it."
              : "Students and teachers can see this bus on the map. Keep the app open: the screen stays on."
            : "Start sharing when the bus leaves. Students and teachers see it on their map."}
        </Text>
        {!on && bus?.isTrackingActive && sharing.phase === "idle" && (
          <Text variant="label" color={colors.status.warning.fg} align="center">
            Sharing was left on from before. Start again, or stop it.
          </Text>
        )}
      </Card>

      {on ? (
        <Button label="Stop sharing location" icon="stop-circle-outline" variant="destructive" onPress={() => void sharing.stop()} loading={busy} />
      ) : (
        <Button label="Start sharing location" icon="navigate-outline" onPress={() => void sharing.start()} loading={busy} />
      )}

      {!!sharing.error && (
        <Card style={{ gap: 8 }}>
          <Text color={colors.destructive}>{sharing.error}</Text>
          {sharing.needsSettings && <Button label="Open settings" variant="secondary" size="sm" onPress={sharing.openSettings} />}
        </Card>
      )}

      {on && (
        <Card style={{ gap: 2 }}>
          <Detail label="Last sent" value={sharing.lastSentAt ? ageLabel(Math.max(0, now - sharing.lastSentAt)) : "Waiting for the first position"} />
          <Detail label="Speed" value={speed === null ? undefined : `${speed} km/h`} />
          <Detail label="GPS accuracy" value={sharing.fix?.accuracy != null ? `${Math.round(sharing.fix.accuracy)} m` : undefined} />
          {!!sharing.sendProblem && (
            <Text variant="caption" color={colors.status.warning.fg} style={{ marginTop: 6 }}>
              {sharing.sendProblem}
            </Text>
          )}
        </Card>
      )}

      {on && sharing.background && (
        <Text variant="caption" muted>
          If sharing stops when the phone is locked, open the phone settings for this app and set Battery to Unrestricted (No restrictions).
        </Text>
      )}

      <Card style={{ gap: 2 }}>
        <Detail label="Bus" value={bus?.busId} />
        <Detail label="Registration" value={bus?.registrationNumber} />
        <Detail label="Route" value={bus?.route} />
      </Card>

      <Button label="Sign out" icon="log-out-outline" variant="destructive" onPress={confirmSignOut} />
    </Screen>
  );
}

export default function BusStaffHome() {
  const { status } = useBusStaff();
  return status === "pending" ? <WaitingForApproval /> : <Sharing />;
}
