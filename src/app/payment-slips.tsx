import { View } from "react-native";
import { SlipActions } from "@/components/payment/SlipActions";
import { RequireRole } from "@/components/RequireRole";
import { Card, EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useMySlips, usePaymentConfig } from "@/hooks/payment";
import { useRefresh } from "@/hooks/useRefresh";
import { formatMethod, formatPaidAt, formatTaka } from "@/lib/payment";

/** The slips of every paid term, completed ones too */
function PaymentSlipsScreen() {
  const { enabled } = usePaymentConfig();
  const slips = useMySlips();
  const { refreshing, onRefresh } = useRefresh(slips);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Payment slips" subtitle="Registration fees of this term and earlier terms" />}
      onRefresh={enabled ? onRefresh : undefined}
      refreshing={refreshing}
    >
      {!enabled ? (
        <EmptyState icon="receipt-outline" title="Not available" description="Payments are not open right now." />
      ) : slips.isPending ? (
        <SkeletonList count={2} lines={3} />
      ) : slips.isError ? (
        <ErrorState title="Couldn't load your payment slips" onRetry={() => void slips.refetch()} />
      ) : slips.data.length === 0 ? (
        <EmptyState icon="receipt-outline" title="No payment slips yet" description="A slip appears here after you pay a term fee." />
      ) : (
        slips.data.map((slip) => (
          <Card key={slip.id} style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">
                  {slip.termName} · {slip.academicSession}
                </Text>
                <Text variant="caption" muted>
                  {slip.academicYear}, {slip.academicTerm}
                </Text>
                <Text variant="caption" muted>
                  {formatMethod(slip.method)} · {formatPaidAt(slip.paidAt)}
                </Text>
              </View>
              <Text variant="subheading">{formatTaka(slip.amount)}</Text>
            </View>
            <SlipActions slip={slip} />
          </Card>
        ))
      )}
    </Screen>
  );
}

export default function PaymentSlipsScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <PaymentSlipsScreen />
    </RequireRole>
  );
}
