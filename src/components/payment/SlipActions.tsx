import { useState } from "react";
import { Alert, View } from "react-native";
import { Button } from "@/components/ui";
import { shareSlip, viewSlip } from "@/lib/paymentSlipPdf";
import type { TermPayment } from "@/types/payment";

/** View and share the slip of a paid bill as PDF */
export function SlipActions({ slip }: { slip: TermPayment }) {
  const [busy, setBusy] = useState(false);

  const run = async (action: (slip: TermPayment) => Promise<void>) => {
    setBusy(true);
    try {
      await action(slip);
    } catch (error) {
      Alert.alert("Couldn't open the slip", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Button label="View PDF" icon="eye-outline" size="sm" variant="secondary" fullWidth={false} disabled={busy} onPress={() => void run(viewSlip)} />
      <Button label="Share PDF" icon="share-outline" size="sm" variant="ghost" fullWidth={false} disabled={busy} onPress={() => void run(shareSlip)} />
    </View>
  );
}
