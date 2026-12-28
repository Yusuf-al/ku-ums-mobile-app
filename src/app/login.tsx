import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { env } from "@/config/env";
import { useTheme } from "@/theme/ThemeProvider";
import { Button, Text, TextField } from "@/components/ui";

export default function LoginScreen() {
  const { signIn, sessionNotice } = useAuth();
  const { colors, radius } = useTheme();
  const [uid, setUid] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!uid.trim() || !password) {
      setError("Enter your ID and password.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(uid, password);
      // The root layout swaps this screen out once the session is ready.
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed. Check your details and try again.");
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient colors={[colors.heroFrom, colors.heroTo]} style={{ paddingBottom: 56 }}>
        <SafeAreaView edges={["top"]}>
          <View style={{ alignItems: "center", gap: 10, paddingTop: 28, paddingHorizontal: 24 }}>
            <View
              style={{
                width: 76,
                height: 76,
                borderRadius: radius["3xl"],
                backgroundColor: "rgba(255,255,255,0.18)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="school" size={40} color="#ffffff" />
            </View>
            <Text variant="display" color="#ffffff" align="center">
              Khulna University
            </Text>
            <Text variant="subheading" color="rgba(255,255,255,0.9)" align="center">
              University Management System
            </Text>
            <Text variant="caption" color="rgba(255,255,255,0.8)">
              Learn · Connect · Excel
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, marginTop: -32 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: radius["3xl"],
              borderWidth: 1,
              borderColor: colors.border,
              padding: 20,
              gap: 16,
            }}
          >
            <View style={{ gap: 2 }}>
              <Text variant="title">Welcome back</Text>
              <Text muted>Sign in with your student or teacher account.</Text>
            </View>

            <TextField
              label="Student or teacher ID"
              icon="person-outline"
              value={uid}
              onChangeText={setUid}
              placeholder="Enter your ID"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
            />
            <TextField
              label="Password"
              icon="lock-closed-outline"
              secure
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />

            {!!sessionNotice && !error && (
              <View accessibilityRole="alert" style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.warning.bg }}>
                <Ionicons name="information-circle" size={18} color={colors.status.warning.fg} />
                <Text color={colors.status.warning.fg} style={{ flex: 1 }}>
                  {sessionNotice}
                </Text>
              </View>
            )}

            {!!error && (
              <View
                accessibilityRole="alert"
                style={{
                  flexDirection: "row",
                  gap: 8,
                  padding: 12,
                  borderRadius: radius.lg,
                  backgroundColor: colors.status.error.bg,
                }}
              >
                <Ionicons name="alert-circle" size={18} color={colors.destructive} />
                <Text color={colors.status.error.fg} style={{ flex: 1 }}>
                  {error}
                </Text>
              </View>
            )}

            <Button label="Sign in" onPress={submit} loading={loading} />

            {!!env.webPortalUrl && (
              <Pressable
                onPress={() => void Linking.openURL(`${env.webPortalUrl}/forgot-password`)}
                accessibilityRole="link"
                style={{ alignSelf: "center", padding: 4 }}
              >
                <Text variant="label" color={colors.primary}>
                  Forgot password?
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
