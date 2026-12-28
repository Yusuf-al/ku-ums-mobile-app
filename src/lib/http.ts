import { env } from "@/config/env";
import type { ApiEnvelope } from "@/types/api";
import { getRefreshToken, getToken, saveToken } from "./session";

export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }

  get isNetwork() {
    return this.status === 0;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isNotFound() {
    return this.status === 404;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** Set false for endpoints that must not send the token (login). */
  auth?: boolean;
}

/** `reason` is set when the server ended the session on purpose (for example a suspended account). */
type UnauthorizedHandler = (reason?: string) => void;
let onUnauthorized: UnauthorizedHandler | null = null;

/** The auth provider registers itself here so a 401 anywhere signs the user out. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

function buildUrl(path: string, query?: Query) {
  const url = `${env.apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  if (!query) return url;

  const search = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");

  return search ? `${url}?${search}` : url;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function messageFrom(data: unknown, fallback: string) {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

let refreshing: Promise<boolean> | null = null;

/**
 * Exchanges the refresh token for a new access token. One call at a time, so
 * a burst of 401s triggers a single refresh. The backend reads the refresh token
 * from a cookie (and, with the backend patch, from the request body).
 */
export function refreshAccessToken(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const refreshToken = getRefreshToken();
        const response = await fetch(`${env.apiBaseUrl}/auth/refresh-token`, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(refreshToken ? { refreshToken } : {}),
          credentials: "include",
        });
        if (!response.ok) return false;
        const body = (await response.json()) as { data?: unknown };
        if (typeof body?.data !== "string" || !body.data) return false;
        await saveToken(body.data);
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

/** Returns the raw JSON body (usually an ApiEnvelope). */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
  isRetry = false
): Promise<T> {
  const { method = "GET", query, body, signal, auth = true } = options;

  if (!env.apiBaseUrl) {
    throw new ApiError("The app is missing its server address (EXPO_PUBLIC_API_BASE_URL).", 0);
  }

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  // Abort on timeout, and also when the caller (React Query) cancels.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.requestTimeoutMs);
  signal?.addEventListener("abort", () => controller.abort());

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      // The web backend also sets an httpOnly cookie. Native networking keeps
      // it in its own cookie jar, which keeps cookie-only endpoints working.
      credentials: "include",
    });
  } catch (error) {
    const aborted = controller.signal.aborted;
    throw new ApiError(
      aborted
        ? "The request took too long. Check your connection and try again."
        : "Can't reach the server. Check your connection and try again.",
      0,
      error
    );
  } finally {
    clearTimeout(timeout);
  }

  const data = await parseBody(response);

  if (!response.ok) {
    // An expired access token: refresh once and replay the request.
    if (response.status === 401 && auth && !isRetry && !path.startsWith("/auth/")) {
      if (await refreshAccessToken()) return request<T>(path, options, true);
    }

    const message = messageFrom(data, `Request failed (${response.status}).`);
    if (auth && response.status === 401) onUnauthorized?.();
    // The backend answers 403 "Your account has been SUSPENDED" on every route.
    if (auth && response.status === 403 && /suspend/i.test(message)) onUnauthorized?.(message);

    throw new ApiError(
      message,
      response.status,
      data
    );
  }

  return data as T;
}

/** Most endpoints reply `{ message, data }`; this returns just `data`. */
export async function requestData<T>(path: string, options?: RequestOptions): Promise<T> {
  const envelope = await request<ApiEnvelope<T>>(path, options);
  return envelope?.data as T;
}
