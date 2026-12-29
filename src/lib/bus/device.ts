import { Platform } from "react-native";
import * as Application from "expo-application";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { cleanDeviceId, isValidDeviceId } from "./rules";

const FALLBACK_KEY = "ku_ums_bus_device_id";
let cached: string | null = null;

const randomId = () =>
  Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8))
    .join("")
    .slice(0, 24);

/**
 * The id the transport office approves. The Android ID / iOS vendor id stay the same for this app on
 * this phone. If the system gives none, a random id is made once and kept in the secure store.
 * It is an identifier, not a secret: the approval by the Super Admin is what protects the bus.
 */
export async function getDeviceId(): Promise<string> {
  if (cached) return cached;

  let native: string | null = null;
  try {
    native = Platform.OS === "android" ? Application.getAndroidId() : await Application.getIosIdForVendorAsync();
  } catch {
    native = null;
  }
  const prefixed = native ? cleanDeviceId(`${Platform.OS}-${native}`) : "";
  if (isValidDeviceId(prefixed)) {
    cached = prefixed;
    return cached;
  }

  try {
    const saved = await SecureStore.getItemAsync(FALLBACK_KEY);
    if (saved && isValidDeviceId(saved)) {
      cached = saved;
      return cached;
    }
  } catch {
    // fall through and make a new one
  }
  const created = `app-${randomId()}`;
  cached = created;
  try {
    await SecureStore.setItemAsync(FALLBACK_KEY, created);
  } catch {
    // Kept in memory for this run
  }
  return created;
}

/** Shown to the Super Admin next to the request, e.g. "Samsung SM-A155F". */
export function getDeviceName(): string {
  const name = [Device.manufacturer, Device.modelName].filter(Boolean).join(" ").trim();
  return (name || `${Platform.OS === "ios" ? "iPhone" : "Android phone"}`).slice(0, 100);
}
