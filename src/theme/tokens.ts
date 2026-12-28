/**
 * Design tokens mapped from ku-ums-frontend/app/globals.css.
 * Names mirror the CSS variables (--primary -> colors.primary) so the two
 * codebases stay easy to compare.
 */

export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  border: string;
  input: string;
  ring: string;
  /** Page chrome (tab bar, headers). */
  sidebar: string;
  sidebarAccent: string;
  /** Deep ink used for headings on the web (#17364D). */
  ink: string;
  chart: [string, string, string, string, string];
  /** Sonner toast palette -> status badges. */
  status: Record<StatusTone, { fg: string; bg: string }>;
  /** Used for hero/gradient surfaces. */
  heroFrom: string;
  heroTo: string;
  scrim: string;
}

export type StatusTone = "success" | "error" | "warning" | "info" | "neutral";

export const lightColors: ThemeColors = {
  background: "#ffffff",
  foreground: "#172b3a",
  card: "#ffffff",
  cardForeground: "#172b3a",
  popover: "#ffffff",
  primary: "#00aeef",
  primaryForeground: "#ffffff",
  secondary: "#e8f7fd",
  secondaryForeground: "#075477",
  muted: "#f1f6f9",
  mutedForeground: "#617585",
  accent: "#fff1e5",
  accentForeground: "#a94d08",
  destructive: "#dc2626",
  border: "#dce6ed",
  input: "#dce6ed",
  ring: "#00aeef",
  sidebar: "#f5fbfe",
  sidebarAccent: "#e4f6fd",
  ink: "#17364d",
  chart: ["#00aeef", "#f58220", "#087ca7", "#36b7a0", "#64748b"],
  status: {
    success: { fg: "#15803d", bg: "#f0fdf4" },
    error: { fg: "#dc2626", bg: "#fef2f2" },
    warning: { fg: "#c2610c", bg: "#fff7ed" },
    info: { fg: "#0086b8", bg: "#f0faff" },
    neutral: { fg: "#617585", bg: "#f1f6f9" },
  },
  heroFrom: "#006d9e",
  heroTo: "#00aeef",
  scrim: "rgba(23,43,58,0.45)",
};

export const darkColors: ThemeColors = {
  background: "#101b26",
  foreground: "#edf5fa",
  card: "#172634",
  cardForeground: "#edf5fa",
  popover: "#172634",
  primary: "#38bdf8",
  primaryForeground: "#082f49",
  secondary: "#203646",
  secondaryForeground: "#d9f2ff",
  muted: "#20303e",
  mutedForeground: "#a3b6c5",
  accent: "#422b1b",
  accentForeground: "#ffb36b",
  destructive: "#f87171",
  border: "#304453",
  input: "#304453",
  ring: "#38bdf8",
  sidebar: "#142330",
  sidebarAccent: "#203646",
  ink: "#edf5fa",
  chart: ["#38bdf8", "#fb923c", "#2dd4bf", "#a78bfa", "#f472b6"],
  status: {
    success: { fg: "#4ade80", bg: "#14291c" },
    error: { fg: "#f87171", bg: "#301919" },
    warning: { fg: "#fb923c", bg: "#2d2116" },
    info: { fg: "#38bdf8", bg: "#142833" },
    neutral: { fg: "#a3b6c5", bg: "#20303e" },
  },
  heroFrom: "#075477",
  heroTo: "#0b86b8",
  scrim: "rgba(0,0,0,0.6)",
};

/** --radius: 0.625rem = 10px, with the same multipliers as @theme inline. */
const BASE_RADIUS = 10;
export const radius = {
  sm: BASE_RADIUS * 0.6,
  md: BASE_RADIUS * 0.8,
  lg: BASE_RADIUS,
  xl: BASE_RADIUS * 1.4,
  "2xl": BASE_RADIUS * 1.8,
  "3xl": BASE_RADIUS * 2.2,
  full: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
} as const;

/**
 * Public Sans for body, Figtree for headings: same pairing as the web app
 * (--font-sans / --font-heading). Loaded in src/app/_layout.tsx.
 */
export const fonts = {
  body: "PublicSans_400Regular",
  bodyMedium: "PublicSans_500Medium",
  bodySemibold: "PublicSans_600SemiBold",
  bodyBold: "PublicSans_700Bold",
  heading: "Figtree_700Bold",
  headingSemibold: "Figtree_600SemiBold",
  headingBold: "Figtree_800ExtraBold",
} as const;

export type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "subheading"
  | "body"
  | "bodyStrong"
  | "caption"
  | "label";

export const typography: Record<
  TextVariant,
  { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }
> = {
  display: { fontFamily: fonts.headingBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  subheading: { fontFamily: fonts.headingSemibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 12, lineHeight: 16 },
};

/** Course accent pairs, from COURSE_COLORS on the web dashboard. */
export const courseAccents = [
  { color: "#00aeef", tint: "#e5f7fd", darkTint: "#12394a" },
  { color: "#f58220", tint: "#fff0e2", darkTint: "#42291a" },
  { color: "#159d78", tint: "#e4f7ef", darkTint: "#12372f" },
  { color: "#7c6ce0", tint: "#f0edff", darkTint: "#2a2650" },
] as const;

/** attendance.utils.ts: < 75 low, 75-85 warning, > 85 good. */
export const ATTENDANCE_THRESHOLDS = { low: 75, good: 85 } as const;

export const shadow = (scheme: "light" | "dark") =>
  scheme === "dark"
    ? {}
    : {
        shadowColor: "#0b3a55",
        shadowOpacity: 0.07,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
      };
