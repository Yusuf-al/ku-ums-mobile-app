import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { buildSlipHtml } from "@/lib/payment";
import type { TermPayment } from "@/types/payment";

/** The phone's own preview. On Android it also has "Save as PDF". */
export async function viewSlip(slip: TermPayment): Promise<void> {
  try {
    await Print.printAsync({ html: buildSlipHtml(slip) });
  } catch (error) {
    // iOS reports closing the preview as an error
    if (Platform.OS !== "ios") throw error;
  }
}

export async function shareSlip(slip: TermPayment): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error("This device cannot share files from the app.");
  const { uri } = await Print.printToFileAsync({ html: buildSlipHtml(slip) });

  const named = new File(Paths.cache, `payment-slip-${slip.studentId}-${slip.slipNo}.pdf`.replace(/[^\w.-]/g, "_"));
  if (named.exists) named.delete();
  await new File(uri).move(named);
  await Sharing.shareAsync(named.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: "Payment slip" });
}
