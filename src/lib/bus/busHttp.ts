import { env } from "@/config/env";
import { ApiError } from "@/lib/http";
import type { ApiEnvelope } from "@/types/api";
import { getBusToken } from "./busSession";
import { getDeviceId } from "./device";

interface BusRequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  /** false for the sign-in itself. */
  auth?: boolean;
}

/** Called when the server refuses the bus token or the phone (bus removed, phone revoked, reset...). */
let onBusSessionEnded: ((message: string) => void) | null = null;
export const setBusSessionEndedHandler = (handler: typeof onBusSessionEnded) => {
  onBusSessionEnded = handler;
};

/**
 * Same server, but with the bus token and the phone id, and nothing of the student / teacher
 * session: a 401 here never signs a user out and the user token is never sent.
 */
export async function busRequestData<T>(path: string, options: BusRequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, auth = true } = options;
  if (!env.apiBaseUrl) throw new ApiError("The app is missing its server address (EXPO_PUBLIC_API_BASE_URL).", 0);

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getBusToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    headers["X-Device-Id"] = await getDeviceId();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.requestTimeoutMs);
  signal?.addEventListener("abort", () => controller.abort());

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      // No cookies: the user session of this phone must not mix with the bus session
      credentials: "omit",
    });
  } catch (error) {
    throw new ApiError(
      controller.signal.aborted
        ? "The request took too long. Check your connection and try again."
        : "Can't reach the server. Check your connection and try again.",
      0,
      error
    );
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const raw = data && typeof data === "object" ? (data as { message?: unknown }).message : undefined;
    const message = typeof raw === "string" && raw.trim() ? raw : `Request failed (${response.status}).`;
    if (auth && (response.status === 401 || response.status === 403)) onBusSessionEnded?.(message);
    throw new ApiError(message, response.status, data);
  }

  return (data as ApiEnvelope<T>)?.data as T;
}
