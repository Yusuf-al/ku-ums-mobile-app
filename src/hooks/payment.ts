import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyPaymentApi, getMySlipsApi, getPaymentConfigApi, startPaymentApi } from "@/api/payment.api";

export const paymentKeys = {
  all: ["payment"] as const,
  config: ["payment", "config"] as const,
  mine: ["payment", "mine"] as const,
  slips: ["payment", "slips"] as const,
};

/**
 * ENABLE_PAYMENT_MODULE on the server decides. Until the answer is there, and when the server
 * does not know payments at all, they count as off.
 */
export function usePaymentConfig() {
  const { data } = useQuery({
    queryKey: paymentKeys.config,
    queryFn: ({ signal }) => getPaymentConfigApi({ signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });
  return { enabled: data?.enabled ?? false, canPayOnline: data?.canPayOnline ?? false };
}

export function useMyPayment() {
  const { enabled } = usePaymentConfig();
  return useQuery({ queryKey: paymentKeys.mine, queryFn: ({ signal }) => getMyPaymentApi({ signal }), enabled });
}

export function useMySlips() {
  const { enabled } = usePaymentConfig();
  return useQuery({ queryKey: paymentKeys.slips, queryFn: ({ signal }) => getMySlipsApi({ signal }), enabled });
}

/** The page address is for one visit only, so it is never kept */
export const useStartPayment = () => useMutation({ mutationFn: startPaymentApi });

export function useRefreshPayments() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: paymentKeys.all });
}
