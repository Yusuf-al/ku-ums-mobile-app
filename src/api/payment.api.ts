import { requestData } from "@/lib/http";
import { asArray } from "@/lib/format";
import type { MyPayment, PaymentConfig, TermPayment } from "@/types/payment";

type Options = { signal?: AbortSignal };

export const getPaymentConfigApi = ({ signal }: Options = {}) => requestData<PaymentConfig>("/payment/config", { signal });

/** The bill of the current term, or null */
export const getMyPaymentApi = async ({ signal }: Options = {}) =>
  (await requestData<MyPayment | null>("/payment/me/current", { signal })) ?? null;

/** Paid terms, completed ones too */
export const getMySlipsApi = async ({ signal }: Options = {}) =>
  asArray<TermPayment>(await requestData<unknown>("/payment/me/slips", { signal }));

export const startPaymentApi = () =>
  requestData<{ paymentUrl: string }>("/payment/me/pay", { method: "POST", body: { client: "app" } });
