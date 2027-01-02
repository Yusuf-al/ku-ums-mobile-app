import type { Accent } from "@/lib/preferences";
import type { ThemeColors } from "./tokens";

type AccentColors = Pick<
  ThemeColors,
  "primary" | "primaryForeground" | "secondary" | "secondaryForeground" | "ring" | "sidebar" | "sidebarAccent" | "heroFrom" | "heroTo"
>;

const light = (primary: string, tint: string, text: string, sidebar: string, heroFrom: string, heroTo: string): AccentColors => ({
  primary,
  primaryForeground: "#ffffff",
  secondary: tint,
  secondaryForeground: text,
  ring: primary,
  sidebar,
  sidebarAccent: tint,
  heroFrom,
  heroTo,
});

const dark = (primary: string, onPrimary: string, tint: string, text: string, heroFrom: string, heroTo: string): AccentColors => ({
  primary,
  primaryForeground: onPrimary,
  secondary: tint,
  secondaryForeground: text,
  ring: primary,
  sidebar: "#142330",
  sidebarAccent: tint,
  heroFrom,
  heroTo,
});

/** KU blue is the normal palette in tokens.ts, so it changes nothing. */
const ACCENT_COLORS: Record<Exclude<Accent, "blue">, { light: AccentColors; dark: AccentColors }> = {
  green: {
    light: light("#0e7f58", "#e6f6ef", "#0b6e4c", "#f5fbf8", "#0a5f42", "#16966a"),
    dark: dark("#3ecf96", "#05301f", "#163a2e", "#c9f3e0", "#0a5f42", "#12805a"),
  },
  purple: {
    light: light("#6552c9", "#f0edff", "#5644b3", "#f9f8ff", "#45359c", "#7d6be0"),
    dark: dark("#a99cf7", "#1f1650", "#2a2650", "#ddd7ff", "#45359c", "#6554c8"),
  },
  orange: {
    light: light("#bf530a", "#fff1e5", "#a84807", "#fffaf6", "#9a4006", "#d9690f"),
    dark: dark("#fb9a4b", "#3b1a02", "#42291a", "#ffdcbd", "#8a3b08", "#bb5a12"),
  },
};

export const ACCENT_OPTIONS: { id: Accent; label: string; swatch: string }[] = [
  { id: "blue", label: "KU blue", swatch: "#00aeef" },
  { id: "green", label: "Green", swatch: "#0e7f58" },
  { id: "purple", label: "Purple", swatch: "#6552c9" },
  { id: "orange", label: "Orange", swatch: "#bf530a" },
];

export const withAccent = (colors: ThemeColors, accent: Accent, scheme: "light" | "dark"): ThemeColors =>
  accent === "blue" ? colors : { ...colors, ...ACCENT_COLORS[accent][scheme] };
