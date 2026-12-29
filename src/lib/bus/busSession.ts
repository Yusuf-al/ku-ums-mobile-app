import * as SecureStore from "expo-secure-store";
import type { BusSummary } from "@/types/bus";

/**
 * Bus staff are not users: their token and bus live under their own keys and never touch
 * the student / teacher session.
 */
const TOKEN_KEY = "ku_ums_bus_token";
const BUS_KEY = "ku_ums_bus_summary";

const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY } as const;

let cachedToken: string | null = null;

export const getBusToken = () => cachedToken;

export interface StoredBusSession {
  token: string;
  bus: BusSummary;
}

export async function loadBusSession(): Promise<StoredBusSession | null> {
  try {
    const [token, bus] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(BUS_KEY)]);
    if (!token || !bus) return null;
    const parsed = JSON.parse(bus) as BusSummary;
    if (!parsed?.id || !parsed.busId) return null;
    cachedToken = token;
    return { token, bus: parsed };
  } catch {
    return null;
  }
}

export async function saveBusSession(session: StoredBusSession): Promise<void> {
  cachedToken = session.token;
  await SecureStore.setItemAsync(TOKEN_KEY, session.token, OPTIONS);
  await SecureStore.setItemAsync(BUS_KEY, JSON.stringify(session.bus), OPTIONS);
}

export async function clearBusSession(): Promise<void> {
  cachedToken = null;
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(BUS_KEY);
  } catch {
    // The in-memory token is already gone.
  }
}
