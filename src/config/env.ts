/**
 * Runtime configuration. EXPO_PUBLIC_* variables are inlined at build time,
 * so set them in `.env` (see `.env.example`) or in your EAS build profile.
 */
const trimSlash = (value: string) => value.replace(/\/+$/, "");

const apiBaseUrl = trimSlash(process.env.EXPO_PUBLIC_API_BASE_URL ?? "");

if (!apiBaseUrl && __DEV__) {
  console.warn(
    "[env] EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env and set it."
  );
}

export const env = {
  apiBaseUrl,
  /** Optional. Defaults to the origin of EXPO_PUBLIC_API_BASE_URL. */
  socketUrl: trimSlash(process.env.EXPO_PUBLIC_SOCKET_URL ?? ""),
  webPortalUrl: trimSlash(process.env.EXPO_PUBLIC_WEB_PORTAL_URL ?? ""),
  /** All "today / now" logic is decided in this zone, matching the web app. */
  timeZoneLabel: "Asia/Dhaka",
  /** Dhaka has no daylight saving, so a fixed offset is exact. */
  utcOffsetMinutes: 6 * 60,
  requestTimeoutMs: 20_000,
} as const;
