import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import { ALERT_KINDS, TONES, type AlertKind, type Tone } from "./tones";

export type ColorMode = "light" | "dark" | "system";
export const ACCENTS = ["blue", "green", "purple", "orange"] as const;
export type Accent = (typeof ACCENTS)[number];

/** Settings of this phone. They stay when the user signs out. */
export interface Preferences {
  colorMode: ColorMode;
  /** Only used for students, see ThemeProvider. */
  accent: Accent;
  messageSound: boolean;
  messageTone: Tone;
  alertSound: boolean;
  alertTone: Tone;
  vibrate: boolean;
  mutedKinds: AlertKind[];
}

export const DEFAULT_PREFERENCES: Preferences = {
  colorMode: "system",
  accent: "blue",
  messageSound: true,
  messageTone: "pop",
  alertSound: true,
  alertTone: "chime",
  vibrate: true,
  mutedKinds: [],
};

const KEY = "ku_ums_preferences";

const oneOf = <T,>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);
const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

/** Anything missing or unknown, for example from an older version, becomes the default. */
export function parsePreferences(raw: string | null): Preferences {
  const d = DEFAULT_PREFERENCES;
  let saved: Partial<Record<keyof Preferences, unknown>> = {};
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object") saved = value;
  } catch {
    return d;
  }
  const tones = TONES.map((t) => t.id);
  const muted = Array.isArray(saved.mutedKinds) ? saved.mutedKinds : [];
  return {
    colorMode: oneOf<ColorMode>(["light", "dark", "system"], saved.colorMode, d.colorMode),
    accent: oneOf(ACCENTS, saved.accent, d.accent),
    messageSound: flag(saved.messageSound, d.messageSound),
    messageTone: oneOf<Tone>(tones, saved.messageTone, d.messageTone),
    alertSound: flag(saved.alertSound, d.alertSound),
    alertTone: oneOf<Tone>(tones, saved.alertTone, d.alertTone),
    vibrate: flag(saved.vibrate, d.vibrate),
    mutedKinds: ALERT_KINDS.map((k) => k.id).filter((id) => muted.includes(id)),
  };
}

// Read at once, so the first screen already has the right colours
function read(): Preferences {
  try {
    return parsePreferences(SecureStore.getItem(KEY));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

let current: Preferences | null = null;
const listeners = new Set<() => void>();

export const getPreferences = () => (current ??= read());

export function setPreferences(change: Partial<Preferences>) {
  current = { ...getPreferences(), ...change };
  listeners.forEach((listener) => listener());
  void SecureStore.setItemAsync(KEY, JSON.stringify(current)).catch(() => undefined);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const usePreferences = () => useSyncExternalStore(subscribe, getPreferences, getPreferences);
