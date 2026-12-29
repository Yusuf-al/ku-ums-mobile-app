import { requestData } from "@/lib/http";
import { busRequestData } from "@/lib/bus/busHttp";
import type { BusLoginResult, BusMe, LiveBusList, LocationPayload } from "@/types/bus";

type Opts = { signal?: AbortSignal };

// ---------- students and teachers (their normal session) ----------

/** Only buses that are active. No people, no phone numbers. */
export const getLiveBusesApi = ({ signal }: Opts = {}) => requestData<LiveBusList>("/bus/live", { signal });

// ---------- bus staff (their own session) ----------

export const busLoginApi = (body: { identifier: string; passkey: string; deviceUniqueId: string; deviceName: string }) =>
  busRequestData<BusLoginResult>("/bus/auth/login", { method: "POST", body, auth: false });

export const getBusMeApi = ({ signal }: Opts = {}) => busRequestData<BusMe>("/bus/auth/me", { signal });

export const startSharingApi = () => busRequestData<{ isTrackingActive: boolean }>("/bus/tracking/start", { method: "POST" });

export const stopSharingApi = () => busRequestData<{ isTrackingActive: boolean }>("/bus/tracking/stop", { method: "POST" });

export const sendLocationApi = (body: LocationPayload, { signal }: Opts = {}) =>
  busRequestData<{ accepted: boolean }>("/bus/location", { method: "POST", body, signal });
