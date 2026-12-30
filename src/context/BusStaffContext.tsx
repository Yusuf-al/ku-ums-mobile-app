import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { busLoginApi, getBusMeApi, stopSharingApi } from "@/api/bus.api";
import { setBusSessionEndedHandler } from "@/lib/bus/busHttp";
import { clearBusSession, loadBusSession, saveBusSession } from "@/lib/bus/busSession";
import { getDeviceId, getDeviceName } from "@/lib/bus/device";
import { validateBusLogin } from "@/lib/bus/rules";
import { endBusSharing } from "@/lib/bus/sharing";
import { ApiError } from "@/lib/http";
import type { BusDeviceStatus, BusSummary } from "@/types/bus";

/**
 * booting    reading the keychain
 * signedOut  no bus staff session
 * pending    signed in with the passkey, the phone waits for the transport office
 * signedIn   this phone is approved and may share the bus location
 *
 * Bus staff are separate from students and teachers: nothing here touches the user session.
 */
export type BusStaffStatus = "booting" | "signedOut" | "pending" | "signedIn";

interface BusStaffContextValue {
  status: BusStaffStatus;
  bus: BusSummary | null;
  /** "pending" or "blocked" explanation, or why the session ended. */
  notice: string | null;
  deviceStatus: BusDeviceStatus | null;
  signIn: (identifier: string, passkey: string) => Promise<void>;
  /** Asks again while the phone waits for approval. Resolves true once approved. */
  checkApproval: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const BusStaffContext = createContext<BusStaffContextValue | null>(null);

export function BusStaffProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BusStaffStatus>("booting");
  const [bus, setBus] = useState<BusSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<BusDeviceStatus | null>(null);
  // Kept in memory only, for "check again" while waiting. Never written to the disk.
  const credentials = useRef<{ identifier: string; passkey: string } | null>(null);

  const end = useCallback(async (message?: string) => {
    credentials.current = null;
    await endBusSharing();
    await clearBusSession();
    setBus(null);
    setDeviceStatus(null);
    setNotice(message ?? null);
    setStatus("signedOut");
  }, []);

  useEffect(() => {
    setBusSessionEndedHandler((message) => void end(message));
    return () => setBusSessionEndedHandler(null);
  }, [end]);

  // Restore the session. If the server is not reachable the saved session is kept (a bus in a tunnel).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadBusSession();
      if (cancelled) return;
      if (!saved) {
        void endBusSharing(); // nothing may run without a bus session
        return setStatus("signedOut");
      }
      setBus(saved.bus);
      setDeviceStatus("APPROVED");
      setStatus("signedIn");
      try {
        const me = await getBusMeApi();
        if (!cancelled) setBus((current) => ({ ...(current ?? saved.bus), ...me }));
      } catch (error) {
        // 401 / 403 already ended the session through the handler
        if (!(error instanceof ApiError) || error.status === 0) return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const attempt = useCallback(async (identifier: string, passkey: string) => {
    const result = await busLoginApi({
      identifier: identifier.trim(),
      passkey,
      deviceUniqueId: await getDeviceId(),
      deviceName: getDeviceName(),
    });
    setBus(result.bus);
    setDeviceStatus(result.status);
    if (result.status === "APPROVED" && result.token) {
      await saveBusSession({ token: result.token, bus: result.bus });
      credentials.current = null;
      setNotice(null);
      setStatus("signedIn");
      return true;
    }
    credentials.current = { identifier, passkey };
    setNotice(null);
    setStatus("pending");
    return false;
  }, []);

  const signIn = useCallback(
    async (identifier: string, passkey: string) => {
      const problem = validateBusLogin(identifier, passkey);
      if (problem) throw new Error(problem);
      await attempt(identifier, passkey);
    },
    [attempt]
  );

  const checkApproval = useCallback(async () => {
    const saved = credentials.current;
    if (!saved) {
      await end("Sign in again to check.");
      return false;
    }
    return attempt(saved.identifier, saved.passkey);
  }, [attempt, end]);

  const signOut = useCallback(async () => {
    // No more positions, then remove the live dot for the students. Best effort: the server also drops a stale one.
    await endBusSharing();
    try {
      if (status === "signedIn") await stopSharingApi();
    } catch {
      // offline: the position simply turns "no recent signal" for the viewers
    }
    await end();
  }, [end, status]);

  const value = useMemo<BusStaffContextValue>(
    () => ({ status, bus, notice, deviceStatus, signIn, checkApproval, signOut }),
    [status, bus, notice, deviceStatus, signIn, checkApproval, signOut]
  );
  return <BusStaffContext.Provider value={value}>{children}</BusStaffContext.Provider>;
}

export function useBusStaff() {
  const value = useContext(BusStaffContext);
  if (!value) throw new Error("useBusStaff must be used inside BusStaffProvider");
  return value;
}
