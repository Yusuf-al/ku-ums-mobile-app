import { AppState, Platform, type AppStateStatus } from "react-native";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./http";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      // Never retry auth or missing-resource errors; retry flaky networks twice.
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
      refetchOnReconnect: true,
    },
  },
});

/** Refetch stale data when the app returns to the foreground. */
export function startFocusManager() {
  if (Platform.OS === "web") return () => {};
  const subscription = AppState.addEventListener("change", (status: AppStateStatus) => {
    focusManager.setFocused(status === "active");
  });
  return () => subscription.remove();
}
