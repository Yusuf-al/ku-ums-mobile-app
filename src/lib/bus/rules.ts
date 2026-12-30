import type { BusFreshness, BusLiveUpdate, LiveBusList, LocationPayload, PublicBus } from "@/types/bus";

/** Khulna University, for a map with nothing to show yet. */
export const CAMPUS_CENTER = { latitude: 22.8993, longitude: 89.5026 } as const;

/** A fix older than this is not sent: the GPS has lost the sky. */
export const MAX_FIX_AGE_MS = 20_000;
/** Viewers refresh this often while the socket is not connected. */
export const POLL_INTERVAL_MS = 5_000;
/** Same limit as the server (bus.validation.ts). */
const MAX_SPEED_MS = 100;

export const isValidCoordinate = (latitude: unknown, longitude: unknown) =>
  typeof latitude === "number" &&
  typeof longitude === "number" &&
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180;

interface Fix {
  latitude: number;
  longitude: number;
  /** Metres per second. GPS gives null or a negative number when it does not know. */
  speed?: number | null;
  /** Degrees. Same: null or negative when unknown. */
  heading?: number | null;
}

const round6 = (value: number) => Math.round(value * 1e6) / 1e6;

/** The body of POST /bus/location, or null for a fix the server would refuse. */
export function toLocationPayload(fix: Fix): LocationPayload | null {
  if (!isValidCoordinate(fix.latitude, fix.longitude)) return null;
  // (0, 0) is what a phone reports before its first fix
  if (fix.latitude === 0 && fix.longitude === 0) return null;

  const payload: LocationPayload = { latitude: round6(fix.latitude), longitude: round6(fix.longitude) };
  if (typeof fix.speed === "number" && Number.isFinite(fix.speed) && fix.speed >= 0) {
    payload.speed = Math.round(Math.min(fix.speed, MAX_SPEED_MS) * 10) / 10;
  }
  if (typeof fix.heading === "number" && Number.isFinite(fix.heading) && fix.heading >= 0) {
    payload.heading = Math.round(fix.heading % 360);
  }
  return payload;
}

/** Whether the newest fix is fresh enough to send. */
export const isFixFresh = (fixTimeMs: number, nowMs: number) => nowMs - fixTimeMs <= MAX_FIX_AGE_MS && nowMs >= fixTimeMs - 5_000;

/** server clock - phone clock, so "5 minutes ago" is right even when the phone clock is wrong. */
export const clockSkewMs = (serverTime: string, receivedAtMs: number) => {
  const server = Date.parse(serverTime);
  return Number.isFinite(server) ? server - receivedAtMs : 0;
};

/** Age of the last position in ms, on the server clock. null when there is none. */
export function positionAgeMs(updatedAt: string | null, nowMs: number, skewMs = 0): number | null {
  if (!updatedAt) return null;
  const time = Date.parse(updatedAt);
  if (!Number.isFinite(time)) return null;
  return Math.max(0, nowMs + skewMs - time);
}

/**
 * live  = sharing now and the position is recent
 * stale = sharing was started but nothing arrived for a while (no signal, phone off)
 * idle  = not sharing
 */
export function freshnessOf(
  bus: Pick<PublicBus, "isTrackingActive" | "updatedAt" | "latitude" | "longitude">,
  liveWindowMs: number,
  nowMs: number,
  skewMs = 0
): BusFreshness {
  if (!bus.isTrackingActive) return "idle";
  const age = positionAgeMs(bus.updatedAt, nowMs, skewMs);
  if (age === null || !isValidCoordinate(bus.latitude, bus.longitude)) return "stale";
  return age <= liveWindowMs ? "live" : "stale";
}

/** "just now", "40 s ago", "5 min ago", "2 h ago", "3 days ago". */
export function ageLabel(ageMs: number | null): string {
  if (ageMs === null) return "No position yet";
  const seconds = Math.floor(ageMs / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds} s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

export const FRESHNESS_LABEL: Record<BusFreshness, string> = {
  live: "Live",
  stale: "No recent signal",
  idle: "Not running",
};

export const speedKmh = (metresPerSecond: number | null | undefined) =>
  typeof metresPerSecond === "number" && Number.isFinite(metresPerSecond) && metresPerSecond >= 0
    ? Math.round(metresPerSecond * 3.6)
    : null;

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export const compassPoint = (heading: number | null | undefined) =>
  typeof heading === "number" && Number.isFinite(heading) && heading >= 0
    ? POINTS[Math.round((heading % 360) / 45) % 8]
    : null;

/** Live buses first, then the ones that lost the signal, then the others. By Bus ID inside a group. */
export function sortBuses(buses: PublicBus[], list: Pick<LiveBusList, "liveWindowMs">, nowMs: number, skewMs = 0): PublicBus[] {
  const rank: Record<BusFreshness, number> = { live: 0, stale: 1, idle: 2 };
  return [...buses].sort(
    (a, b) =>
      rank[freshnessOf(a, list.liveWindowMs, nowMs, skewMs)] - rank[freshnessOf(b, list.liveWindowMs, nowMs, skewMs)] ||
      a.busId.localeCompare(b.busId, undefined, { numeric: true })
  );
}

const isOlder = (a: string | null, b: string | null) => Boolean(b) && (!a || Date.parse(a) < Date.parse(b as string));

/** A list that was on its way while a newer position came over the socket must not move the bus back. */
export function keepNewer<T extends LiveBusList>(fetched: T, current: LiveBusList | undefined): T {
  if (!current) return fetched;
  const shown = new Map(current.data.map((bus) => [bus.id, bus]));
  return {
    ...fetched,
    data: fetched.data.map((bus) => {
      const now = shown.get(bus.id);
      return now && isOlder(bus.updatedAt, now.updatedAt)
        ? { ...bus, isTrackingActive: now.isTrackingActive, latitude: now.latitude, longitude: now.longitude, speed: now.speed, heading: now.heading, updatedAt: now.updatedAt }
        : bus;
    }),
  };
}

/** Applies a socket update to the list. Unknown buses are ignored (the next poll adds them). */
export function applyLiveUpdate<T extends LiveBusList>(list: T, update: BusLiveUpdate): T {
  const known = list.data.find((bus) => bus.id === update.id);
  if (!known || isOlder(update.updatedAt, known.updatedAt)) return list;
  return {
    ...list,
    data: list.data.map((bus) =>
      bus.id === update.id
        ? {
            ...bus,
            isTrackingActive: update.isTrackingActive,
            latitude: update.latitude,
            longitude: update.longitude,
            speed: update.speed,
            heading: update.heading,
            updatedAt: update.updatedAt,
          }
        : bus
    ),
  };
}

/** Only an object that looks like a live update. Anything else from the socket is dropped. */
export function parseLiveUpdate(value: unknown): BusLiveUpdate | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string" || typeof v.busId !== "string" || typeof v.isTrackingActive !== "boolean") return null;
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  const latitude = num(v.latitude);
  const longitude = num(v.longitude);
  return {
    id: v.id,
    busId: v.busId,
    isTrackingActive: v.isTrackingActive,
    latitude: latitude !== null && longitude !== null && isValidCoordinate(latitude, longitude) ? latitude : null,
    longitude: latitude !== null && longitude !== null && isValidCoordinate(latitude, longitude) ? longitude : null,
    speed: num(v.speed),
    heading: num(v.heading),
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : null,
  };
}

/** Bus staff sign-in form. Returns the message to show, or null when it can be sent. */
export function validateBusLogin(identifier: string, passkey: string): string | null {
  if (!identifier.trim()) return "Enter the Bus ID or the registration number.";
  if (identifier.trim().length > 60) return "That Bus ID is too long.";
  if (!passkey) return "Enter the passkey.";
  if (passkey.length > 32) return "The passkey is at most 32 characters.";
  return null;
}

/** The server accepts letters, digits and . _ : - for a device id (8 to 128 characters). */
export const isValidDeviceId = (value: string) => /^[A-Za-z0-9._:-]{8,128}$/.test(value);

/** Keeps only what the server accepts, so a strange vendor id cannot make every sign-in fail. */
export const cleanDeviceId = (value: string) => value.replace(/[^A-Za-z0-9._:-]/g, "").slice(0, 128);

/** The viewer. Only for the map on this phone. */
export interface MyLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

export interface MapPoint {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  heading: number | null;
  freshness: BusFreshness;
}

/** The buses that can be drawn: with a position, and still showing something worth seeing. */
export function toMapPoints(buses: PublicBus[], list: Pick<LiveBusList, "liveWindowMs">, nowMs: number, skewMs = 0): MapPoint[] {
  return buses.flatMap((bus) => {
    if (!isValidCoordinate(bus.latitude, bus.longitude)) return [];
    const freshness = freshnessOf(bus, list.liveWindowMs, nowMs, skewMs);
    // A bus that is not running has no position worth showing
    if (freshness === "idle") return [];
    return [{ id: bus.id, label: bus.busId, latitude: bus.latitude as number, longitude: bus.longitude as number, heading: bus.heading, freshness }];
  });
}

/** Why the phone cannot share, from the status the server answered with. */
export const DEVICE_STATUS_COPY = {
  PENDING_APPROVAL: {
    title: "Waiting for approval",
    body: "The transport office has to approve this phone before it can share the bus location. Ask them to approve it, then check again.",
  },
  REVOKED: {
    title: "This phone was blocked",
    body: "The transport office blocked this phone. Ask them to reset the bus, then sign in again.",
  },
  UNBOUND: {
    title: "No phone approved",
    body: "No phone is approved for this bus yet.",
  },
  APPROVED: { title: "Approved", body: "This phone can share the bus location." },
} as const;
