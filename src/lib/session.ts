import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import type { StudentJwtPayload } from "@/types/auth";

const TOKEN_KEY = "ku_ums_access_token";
const REFRESH_KEY = "ku_ums_refresh_token";

/** In-memory copy so every request does not hit the keychain. */
let cachedToken: string | null = null;
let cachedRefresh: string | null = null;

export function getToken(): string | null {
  return cachedToken;
}

export function getRefreshToken(): string | null {
  return cachedRefresh;
}

/** Reads the token from the OS keychain / keystore into memory. */
export async function loadToken(): Promise<string | null> {
  try {
    cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    cachedRefresh = await SecureStore.getItemAsync(REFRESH_KEY);
  } catch {
    cachedToken = null;
    cachedRefresh = null;
  }
  return cachedToken;
}

export async function saveToken(token: string): Promise<void> {
  cachedToken = token;
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    // Readable after first unlock so a background refresh does not fail,
    // and never migrated to another device through a backup.
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function saveRefreshToken(token: string): Promise<void> {
  cachedRefresh = token;
  await SecureStore.setItemAsync(REFRESH_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function clearToken(): Promise<void> {
  cachedToken = null;
  cachedRefresh = null;
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  } catch {
    // Nothing useful to do: the in-memory token is already gone.
  }
}

export function decodeToken(token: string): StudentJwtPayload | null {
  try {
    return jwtDecode<StudentJwtPayload>(token);
  } catch {
    return null;
  }
}

/** True when the token is malformed or past its `exp` claim (30s of skew). */
export function isTokenExpired(token: string): boolean {
  const payload = decodeToken(token);
  if (!payload) return true;
  if (!payload.exp) return false;
  return payload.exp * 1000 <= Date.now() + 30_000;
}
