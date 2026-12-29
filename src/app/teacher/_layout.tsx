import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";

/** The teacher tabs are the first screen, also when this layout is opened without a URL. */
export const unstable_settings = { initialRouteName: "(tabs)" };

/** Everything under /teacher is for teacher accounts only. */
export default function TeacherLayout() {
  const { role } = useAuth();
  const { colors } = useTheme();

  if (role !== "TEACHER") return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
