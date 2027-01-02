import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useBusStaff } from "@/context/BusStaffContext";
import { useTheme } from "@/theme/ThemeProvider";
import { Button, Text, TextField } from "@/components/ui";
import { BrandHeader } from "@/components/Brand";

/** Not a user account: the bus and its passkey, on the one phone the transport office approved. */
export default function BusStaffLoginScreen() {
  const { signIn, notice } = useBusStaff();
  const { colors, radius } = useTheme();
  const [identifier, setIdentifier] = useState("");
  const [passkey, setPasskey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      await signIn(identifier, passkey);
      // The root layout swaps this screen out once the sign-in is done.
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed. Check the details and try again.");
      setLoading(false);
    }
  };

  const shown = error ?? notice;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient colors={[colors.heroFrom, colors.heroTo]} style={{ paddingBottom: 56 }}>
        <SafeAreaView edges={["top"]}>
          <View style={{ paddingTop: 24, paddingHorizontal: 24 }}>
            <BrandHeader />
            <Text variant="subheading" color="rgba(255,255,255,0.9)" align="center" style={{ marginTop: 8 }}>
              Bus staff
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, marginTop: -32 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <View style={{ backgroundColor: colors.card, borderRadius: radius["3xl"], borderWidth: 1, borderColor: colors.border, padding: 20, gap: 16 }}>
            <View style={{ gap: 2 }}>
              <Text variant="title">Bus sign-in</Text>
              <Text muted>Use the Bus ID (or registration number) and the passkey from the transport office. The first time, they have to approve this phone.</Text>
            </View>

            <TextField
              label="Bus ID or registration number"
              icon="bus-outline"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="BUS-01"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
            />
            <TextField
              label="Passkey"
              icon="key-outline"
              secure
              value={passkey}
              onChangeText={setPasskey}
              placeholder="Enter the passkey"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={submit}
            />

            {!!shown && (
              <View
                accessibilityRole="alert"
                style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: error ? colors.status.error.bg : colors.status.warning.bg }}
              >
                <Ionicons name={error ? "alert-circle" : "information-circle"} size={18} color={error ? colors.destructive : colors.status.warning.fg} />
                <Text color={error ? colors.status.error.fg : colors.status.warning.fg} style={{ flex: 1 }}>
                  {shown}
                </Text>
              </View>
            )}

            <Button label="Sign in" onPress={submit} loading={loading} />

            <Pressable onPress={() => router.replace("/login" as never)} accessibilityRole="link" style={{ alignSelf: "center", padding: 4 }}>
              <Text variant="label" color={colors.primary}>
                Student or teacher? Sign in here
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
