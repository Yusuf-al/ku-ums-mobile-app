import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";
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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";

  const theme = useMemo<Theme>(
    () => ({
      scheme,
      colors: scheme === "dark" ? darkColors : lightColors,
      radius,
      spacing,
      shadow: shadow(scheme),
    }),
    [scheme]
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme must be used inside ThemeProvider");
  return theme;
}
