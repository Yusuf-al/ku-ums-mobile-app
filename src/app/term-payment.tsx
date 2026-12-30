import { useEffect, useState } from "react";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { RequireRole } from "@/components/RequireRole";
import { Button, EmptyState, ErrorState, Screen, ScreenHeader, Skeleton } from "@/components/ui";
import { useRefreshPayments, useStartPayment } from "@/hooks/payment";
import { outcomeFromUrl } from "@/lib/payment";
import { useTheme } from "@/theme/ThemeProvider";
import type { PaymentOutcome } from "@/types/payment";

const RESULTS: Record<PaymentOutcome, Pick<React.ComponentProps<typeof EmptyState>, "icon" | "title" | "description">> = {
  paid: {
    icon: "checkmark-circle-outline",
    title: "Payment received",
    description: "Your slip is ready in More, under Payment slips.",
  },
  failed: { icon: "close-circle-outline", title: "The payment failed", description: "You can go back and try again." },
  cancelled: { icon: "arrow-undo-outline", title: "The payment was cancelled", description: "You can pay later." },
  pending: {
    icon: "time-outline",
    title: "We are still checking your payment",
    description: "Do not pay again yet. Refresh the term registration page in a minute.",
  },
};

/** The payment service's own page. Card numbers and PINs are typed there and never reach this app. */
function TermPaymentScreen() {
  const { colors } = useTheme();
  const { mutate: start, data, error } = useStartPayment();
  const refreshPayments = useRefreshPayments();
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);
  const [pageFailed, setPageFailed] = useState(false);

  useEffect(() => start(), [start]);

  // Also when the student leaves half way: the payment may have gone through
  useEffect(
    () => () => {
      void refreshPayments();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the screen closes
    []
  );

  const onUrl = (url: string) => {
    const result = outcomeFromUrl(url);
    if (result) setOutcome(result);
  };

  const header = <ScreenHeader back title="Pay term fee" />;

  if (data && !outcome && !pageFailed) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        {/* The package types make the props `never` unless the generic is given */}
        <WebView<object>
          source={{ uri: data.paymentUrl }}
          onNavigationStateChange={({ url }) => onUrl(url)}
          onError={() => setPageFailed(true)}
          startInLoadingState
          javaScriptEnabled
          domStorageEnabled
          // Bank pages that open a window stay in this one
          setSupportMultipleWindows={false}
          allowFileAccess={false}
          style={{ flex: 1, backgroundColor: colors.background }}
        />
      </SafeAreaView>
    );
  }

  return (
    <Screen edges={["top", "bottom"]} header={header}>
      {outcome ? (
        <>
          <EmptyState {...RESULTS[outcome]} />
          <Button label="Done" onPress={() => router.back()} />
        </>
      ) : error || pageFailed ? (
        <>
          <ErrorState title="Couldn't open the payment page" message={error?.message ?? "Check your internet connection."} />
          <Button label="Go back" onPress={() => router.back()} />
        </>
      ) : (
        <Skeleton height={320} radius={24} />
      )}
    </Screen>
  );
}

export default function TermPaymentScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <TermPaymentScreen />
    </RequireRole>
  );
}
