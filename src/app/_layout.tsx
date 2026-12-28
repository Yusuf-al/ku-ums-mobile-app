import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  PublicSans_400Regular,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
} from "@expo-google-fonts/public-sans";
import { Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold } from "@expo-google-fonts/figtree";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { queryClient, startFocusManager } from "@/lib/queryClient";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { BootError } from "@/components/BootError";

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status } = useAuth();
  const { colors, scheme } = useTheme();

  useEffect(() => {
    if (status !== "booting") void SplashScreen.hideAsync();
  }, [status]);

  // Keep the splash screen up while the session is being checked.
  if (status === "booting") return null;
  if (status === "unreachable") return <BootError />;

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={status === "signedIn"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="courses/index" />
          <Stack.Screen name="courses/[id]" />
          <Stack.Screen name="assessments/index" />
          <Stack.Screen name="assessments/[id]" />
          <Stack.Screen name="upcoming-classes" />
          <Stack.Screen name="exam-routine" />
          <Stack.Screen name="term-registration" />
          <Stack.Screen name="teacher" />
          <Stack.Screen name="chat/index" />
          <Stack.Screen name="chat/[courseId]" />
        </Stack.Protected>

        <Stack.Protected guard={status === "needsSetup"}>
          <Stack.Screen name="setup-required" />
        </Stack.Protected>

        <Stack.Protected guard={status === "signedOut"}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });

  useEffect(() => startFocusManager(), []);

  // A font failure should not brick the app: fall back to system fonts.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
