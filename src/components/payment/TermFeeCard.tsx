import { View } from "react-native";
import { router } from "expo-router";
import { Badge, Button, Card, Text } from "@/components/ui";
import { useMyPayment, usePaymentConfig } from "@/hooks/payment";
import { formatNumber, titleCase } from "@/lib/format";
import { formatTaka } from "@/lib/payment";
import { useTheme } from "@/theme/ThemeProvider";
import { SlipActions } from "./SlipActions";

function Line({ label, amount, strong }: { label: string; amount: number; strong?: boolean }) {
  const variant = strong ? "bodyStrong" : "body";
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text variant={variant} muted={!strong} style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text variant={variant}>{formatTaka(amount)}</Text>
    </View>
  );
}

/** The student's bill of the current term. Nothing before registering or while payments are off. */
export function TermFeeCard() {
  const { colors } = useTheme();
  const { enabled, canPayOnline } = usePaymentConfig();
  const { data: bill } = useMyPayment();

  if (!enabled || !bill) return null;

  const paid = bill.status === "PAID";
  const active = bill.registrationStatus === "PENDING" || bill.registrationStatus === "APPROVED";
  if (!paid && !active) return null;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subheading">Term fee</Text>
          <Text variant="caption" muted>
            {bill.termName} · {bill.academicSession} · {formatNumber(bill.credits)} credits
          </Text>
        </View>
        <Badge label={paid ? "Paid" : "Unpaid"} tone={paid ? "success" : "warning"} />
      </View>

      <View style={{ gap: 6 }}>
        {bill.feeItems.map((item) => (
          <Line key={item.label} label={item.label} amount={item.amount} />
        ))}
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
        <Line label="Total" amount={bill.amount} strong />
      </View>

      <Text variant="caption" muted>
        Registration: {titleCase(bill.registrationStatus)}.{" "}
        {paid
          ? "All your slips are in More, under Payment slips."
          : canPayOnline
            ? "Pay with bKash, Nagad, Rocket or a card."
            : "Online payment is not open yet."}
      </Text>

      {paid ? (
        <SlipActions slip={bill} />
      ) : (
        <Button
          label={`Pay ${formatTaka(bill.amount)}`}
          icon="card-outline"
          disabled={!canPayOnline}
          onPress={() => router.push("/term-payment" as never)}
        />
      )}
    </Card>
  );
}
