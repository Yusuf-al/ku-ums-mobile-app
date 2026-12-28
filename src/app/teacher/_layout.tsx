import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";

/** Everything under /teacher is for teacher accounts only. */
export default function TeacherLayout() {
  const { role } = useAuth();
  const { colors } = useTheme();

  if (role !== "TEACHER") return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
