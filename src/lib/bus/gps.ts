import { isValidCoordinate } from "./rules";

/** One reading of the phone's GPS. */
export interface Fix {
  latitude: number;
  longitude: number;
  /** Metres per second, null when unknown. */
  speed: number | null;
  /** Degrees, null when unknown. */
  heading: number | null;
  /** Radius in metres the phone is fairly sure about, null when unknown. */
  accuracy: number | null;
  /** Phone clock, when the GPS made the fix. */
  time: number;
}

export interface GpsFilter {
  last: Fix | null;
  /** Readings in a row that were too far away to believe. */
  jumps: number;
}

export const EMPTY_FILTER: GpsFilter = { last: null, jumps: 0 };

const GOOD_ACCURACY_M = 35;
/** Between tall buildings nothing better may come, so after a while this is accepted too. */
const POOR_ACCURACY_M = 100;
const POOR_AFTER_MS = 20_000;
/** 150 km/h. Faster than that is a GPS error, not a bus. */
const MAX_BUS_SPEED = 42;
/** After this many "impossible" readings in a row, the old position was the wrong one. */
const MAX_JUMPS = 3;
const STANDING_SPEED = 0.8;
/** Below this the GPS direction is a guess. */
const HEADING_SPEED = 1.5;
const HEADING_DISTANCE_M = 8;

const RAD = Math.PI / 180;

export function distanceMetres(a: Pick<Fix, "latitude" | "longitude">, b: Pick<Fix, "latitude" | "longitude">): number {
  const dLat = (b.latitude - a.latitude) * RAD;
  const dLon = (b.longitude - a.longitude) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * RAD) * Math.cos(b.latitude * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a: Pick<Fix, "latitude" | "longitude">, b: Pick<Fix, "latitude" | "longitude">): number {
  const dLon = (b.longitude - a.longitude) * RAD;
  const y = Math.sin(dLon) * Math.cos(b.latitude * RAD);
  const x = Math.cos(a.latitude * RAD) * Math.sin(b.latitude * RAD) - Math.sin(a.latitude * RAD) * Math.cos(b.latitude * RAD) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

const known = (value: number | null): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * Decides whether a reading is good enough to show, and steadies it: a bus that stands still
 * stays in one place and keeps its direction. `accepted` is null when the reading is dropped.
 */
export function filterFix(state: GpsFilter, fix: Fix): { state: GpsFilter; accepted: Fix | null } {
  const { last } = state;
  const drop = { state, accepted: null };

  if (!isValidCoordinate(fix.latitude, fix.longitude) || (fix.latitude === 0 && fix.longitude === 0)) return drop;
  if (last && fix.time <= last.time) return drop;

  const elapsed = last ? fix.time - last.time : Infinity;
  const accuracy = known(fix.accuracy) ? fix.accuracy : GOOD_ACCURACY_M;
  if (accuracy > POOR_ACCURACY_M) return drop;
  if (accuracy > GOOD_ACCURACY_M && last && elapsed < POOR_AFTER_MS) return drop;

  if (!last) return { state: { last: fix, jumps: 0 }, accepted: fix };

  const distance = distanceMetres(last, fix);
  const margin = accuracy + (known(last.accuracy) ? last.accuracy : 0);
  if (distance - margin > MAX_BUS_SPEED * (elapsed / 1000) && state.jumps + 1 < MAX_JUMPS) {
    return { state: { last, jumps: state.jumps + 1 }, accepted: null };
  }

  const speed = known(fix.speed) ? fix.speed : null;
  const standing = speed !== null ? speed < STANDING_SPEED && distance < Math.max(accuracy, 10) : distance < 4;
  let heading = last.heading;
  if (!standing) {
    if (known(fix.heading) && speed !== null && speed >= HEADING_SPEED) heading = fix.heading;
    else if (distance >= HEADING_DISTANCE_M) heading = bearing(last, fix);
  }

  const accepted: Fix = standing
    ? { ...fix, latitude: last.latitude, longitude: last.longitude, speed: 0, heading }
    : { ...fix, heading };
  return { state: { last: accepted, jumps: 0 }, accepted };
}

export const MOVING_SEND_MS = 2_000;
/** Standing still: only often enough to stay "live" for the viewers. */
export const STANDING_SEND_MS = 10_000;

/** Whether it is time to send again. The small margin absorbs GPS readings that come a bit early. */
export function isSendDue(fix: Fix, lastSentFix: Fix | null, lastAttemptAt: number, now: number): boolean {
  if (!lastSentFix) return true;
  const moved = fix.latitude !== lastSentFix.latitude || fix.longitude !== lastSentFix.longitude;
  return now - lastAttemptAt >= (moved ? MOVING_SEND_MS : STANDING_SEND_MS) - 300;
}
