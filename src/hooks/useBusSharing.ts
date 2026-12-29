import { useCallback, useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import * as Location from "expo-location";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { sendLocationApi, startSharingApi, stopSharingApi } from "@/api/bus.api";
import { ApiError } from "@/lib/http";
import { isFixFresh, SEND_INTERVAL_MS, toLocationPayload } from "@/lib/bus/rules";

export type SharingPhase = "idle" | "starting" | "sharing" | "stopping";

interface Fix {
  latitude: number;
  longitude: number;
  speed: number | null;
  heading: number | null;
  accuracy: number | null;
  /** Phone clock, when the GPS made the fix. */
  time: number;
}

const KEEP_AWAKE_TAG = "bus-sharing";

/**
 * Bus staff: reads the GPS while the app is open and sends the newest fix to the server every
 * few seconds. Foreground only: the phone must stay unlocked with the app open (the screen is
 * kept on while sharing). Stopping, or a server that ends the session, stops the GPS at once.
 */
export function useBusSharing() {
  const [phase, setPhase] = useState<SharingPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  const [needsSettings, setNeedsSettings] = useState(false);

  const watch = useRef<Location.LocationSubscription | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const latest = useRef<Fix | null>(null);
  const sending = useRef(false);
  const active = useRef(false);

  const release = useCallback(() => {
    active.current = false;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    watch.current?.remove();
    watch.current = null;
    latest.current = null;
    void deactivateKeepAwake(KEEP_AWAKE_TAG);
  }, []);

  const sendLatest = useCallback(async () => {
    const current = latest.current;
    if (!active.current || sending.current || !current) return;
    if (!isFixFresh(current.time, Date.now())) {
      setSendProblem("Waiting for a GPS signal. Move to an open sky if this stays.");
      return;
    }
    const payload = toLocationPayload(current);
    if (!payload) return;

    sending.current = true;
    try {
      try {
        await sendLocationApi(payload);
      } catch (e) {
        // The server stopped the sharing (another session, a restart): start again once
        if (e instanceof ApiError && e.status === 409) {
          await startSharingApi();
          await sendLocationApi(payload);
        } else {
          throw e;
        }
      }
      setLastSentAt(Date.now());
      setSendProblem(null);
    } catch (e) {
      // Offline or slow: keep trying. A refused session is handled by the bus session itself.
      setSendProblem(e instanceof Error ? e.message : "Could not send the location.");
    } finally {
      sending.current = false;
    }
  }, []);

  const start = useCallback(async () => {
    if (phase === "starting" || phase === "sharing") return;
    setError(null);
    setNeedsSettings(false);
    setPhase("starting");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setNeedsSettings(!permission.canAskAgain);
        throw new Error("Location permission is needed to share the bus position.");
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        throw new Error("Turn on the phone's location (GPS) and try again.");
      }

      await startSharingApi();

      active.current = true;
      watch.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2_000, distanceInterval: 0 },
        (position) => {
          const next: Fix = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            speed: position.coords.speed,
            heading: position.coords.heading,
            accuracy: position.coords.accuracy,
            time: position.timestamp,
          };
          const first = latest.current === null;
          latest.current = next;
          setFix(next);
          // Do not make the viewers wait for the next tick
          if (first) void sendLatest();
        }
      );
      timer.current = setInterval(() => void sendLatest(), SEND_INTERVAL_MS);
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
      setPhase("sharing");
    } catch (e) {
      release();
      // Best effort: do not leave a "live" bus without a phone sending
      void stopSharingApi().catch(() => undefined);
      setError(e instanceof Error ? e.message : "Could not start sharing.");
      setPhase("idle");
    }
  }, [phase, release, sendLatest]);

  const stop = useCallback(async () => {
    if (phase === "stopping") return;
    setPhase("stopping");
    release();
    try {
      await stopSharingApi();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not tell the server. The bus shows as not live in a few minutes.");
    } finally {
      setFix(null);
      setPhase("idle");
    }
  }, [phase, release]);

  // Leaving the screen ends the GPS reading (signing out also tells the server)
  useEffect(() => release, [release]);

  const openSettings = useCallback(() => void Linking.openSettings(), []);

  return { phase, error, fix, lastSentAt, sendProblem, needsSettings, start, stop, openSettings };
}
