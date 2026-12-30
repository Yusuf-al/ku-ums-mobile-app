import { useCallback, useEffect, useSyncExternalStore } from "react";
import { Linking } from "react-native";
import { getSharingState, resumeBusSharing, startBusSharing, stopBusSharing, subscribeSharing } from "@/lib/bus/sharing";

/** The bus staff screen's view of the sharing. Leaving the screen does not stop it: see lib/bus/sharing.ts. */
export function useBusSharing() {
  const state = useSyncExternalStore(subscribeSharing, getSharingState, getSharingState);

  useEffect(() => {
    void resumeBusSharing();
  }, []);

  const openSettings = useCallback(() => void Linking.openSettings(), []);
  return { ...state, start: startBusSharing, stop: stopBusSharing, openSettings };
}
