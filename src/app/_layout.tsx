import { useEffect, useState } from "react";
import { View } from "react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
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
import { BusStaffProvider, useBusStaff } from "@/context/BusStaffContext";
import { startOfflineStore } from "@/lib/offline";
import { queryClient, startFocusManager } from "@/lib/queryClient";
import { ThemeProvider, useAllowAccent, useTheme } from "@/theme/ThemeProvider";
import { PushManager } from "@/components/PushManager";
import { BootError } from "@/components/BootError";
import { AnimatedSplash, SPLASH_BACKGROUND } from "@/components/AnimatedSplash";

void SplashScreen.preventAutoHideAsync();

function RootNavigator({ onReady }: { onReady: () => void }) {
  const { status, role } = useAuth();
  // Bus staff sign in separately from students and teachers
  const { status: busStatus } = useBusStaff();
  const { colors, scheme } = useTheme();
  useAllowAccent(status === "signedIn" && role === "STUDENT");

  // The animated splash stays on top until the session check is done.
  useEffect(() => {
    if (status !== "booting" && busStatus !== "booting") onReady();
  }, [status, busStatus, onReady]);

  if (status === "booting" || busStatus === "booting") return null;
  if (status === "unreachable") return <BootError />;

  return (
    <>
      {status === "signedIn" && <PushManager />}
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        {/*
          The first screen of the group that opens decides where a fresh sign-in lands, so a teacher and
          a student each get their own group. (Landing on the student tabs and redirecting a teacher
          from there left a blank screen until the app was reloaded.)
        */}
        <Stack.Protected guard={status === "signedIn" && role === "TEACHER"}>
          <Stack.Screen name="teacher" />
        </Stack.Protected>

        <Stack.Protected guard={status === "signedIn" && role === "STUDENT"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="courses/index" />
          <Stack.Screen name="courses/[id]" />
          <Stack.Screen name="assessments/index" />
          <Stack.Screen name="assessments/[id]" />
          <Stack.Screen name="upcoming-classes" />
          <Stack.Screen name="exam-routine" />
          <Stack.Screen name="term-registration" />
          <Stack.Screen name="term-payment" />
          <Stack.Screen name="payment-slips" />
        </Stack.Protected>

        {/* Both roles */}
        <Stack.Protected guard={status === "signedIn"}>
          <Stack.Screen name="notifications" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="change-password" />
          <Stack.Screen name="announcements/index" />
          <Stack.Screen name="announcements/[id]" />
          <Stack.Screen name="chat/index" />
          <Stack.Screen name="chat/[courseId]" />
          <Stack.Screen name="chat/files/[courseId]" />
          <Stack.Screen name="bus/index" />
          <Stack.Screen name="bus/[id]" />
        </Stack.Protected>

        <Stack.Protected guard={status === "needsSetup"}>
          <Stack.Screen name="setup-required" />
        </Stack.Protected>

        <Stack.Protected guard={status === "signedOut" && busStatus === "signedOut"}>
          <Stack.Screen name="login" />
          <Stack.Screen name="bus-staff/login" />
        </Stack.Protected>

        {/* A bus phone: no student or teacher is signed in, the bus is */}
        <Stack.Protected guard={status === "signedOut" && (busStatus === "pending" || busStatus === "signedIn")}>
          <Stack.Screen name="bus-staff/index" />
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

  const [navReady, setNavReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => startFocusManager(), []);
  useEffect(() => startOfflineStore(queryClient), []);

  // A font failure should not brick the app: fall back to system fonts.
  const fontsReady = fontsLoaded || !!fontError;

  return (
    <View style={{ flex: 1, backgroundColor: SPLASH_BACKGROUND }}>
      {fontsReady && (
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <KeyboardProvider>
                <AuthProvider>
                  <BusStaffProvider>
                    <RootNavigator onReady={() => setNavReady(true)} />
                  </BusStaffProvider>
                </AuthProvider>
              </KeyboardProvider>
            </ThemeProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      )}
      {!splashDone && <AnimatedSplash appReady={fontsReady && navReady} onDone={() => setSplashDone(true)} />}
    </View>
  );
}
