import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Appearance, Platform, useColorScheme } from "react-native";
import { usePreferences } from "@/lib/preferences";
import { withAccent } from "./accents";
import {
  darkColors,
  lightColors,
  radius,
  shadow,
  spacing,
  type ThemeColors,
} from "./tokens";

export interface Theme {
  scheme: "light" | "dark";
  colors: ThemeColors;
  radius: typeof radius;
  spacing: typeof spacing;
  shadow: ReturnType<typeof shadow>;
}

const ThemeContext = createContext<Theme | null>(null);
const AccentContext = createContext<(allowed: boolean) => void>(() => undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorMode, accent } = usePreferences();
  const phoneScheme = useColorScheme() === "dark" ? "dark" : "light";
  const scheme = colorMode === "system" ? phoneScheme : colorMode;
  // Theme colours are for students. Teachers and the sign-in page always have KU blue.
  const [accentAllowed, setAccentAllowed] = useState(false);

  // The phone's own windows (alerts, keyboard) follow the app
  useEffect(() => {
    if (Platform.OS !== "web") Appearance.setColorScheme(colorMode === "system" ? "auto" : colorMode);
  }, [colorMode]);

  const theme = useMemo<Theme>(
    () => ({
      scheme,
      colors: withAccent(scheme === "dark" ? darkColors : lightColors, accentAllowed ? accent : "blue", scheme),
      radius,
      spacing,
      shadow: shadow(scheme),
    }),
    [scheme, accent, accentAllowed]
  );

  return (
    <AccentContext.Provider value={setAccentAllowed}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </AccentContext.Provider>
  );
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside ThemeProvider");
  return theme;
}

/** Called once, where the signed-in role is known. */
export function useAllowAccent(allowed: boolean) {
  const setAllowed = useContext(AccentContext);
  useEffect(() => setAllowed(allowed), [allowed, setAllowed]);
}
