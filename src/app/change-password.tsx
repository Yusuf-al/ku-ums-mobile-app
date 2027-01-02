import { useState } from "react";
import { Alert, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Screen, ScreenHeader, Text, TextField } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { isStrongPassword, PASSWORD_RULES } from "@/lib/password";
import { useTheme } from "@/theme/ThemeProvider";

/** For students and teachers. */
export default function ChangePasswordScreen() {
  const { changePassword } = useAuth();
  const { colors, radius } = useTheme();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem =
    newPassword && newPassword === oldPassword
      ? "The new password must be different from the current one."
      : repeated && repeated !== newPassword
        ? "The two new passwords are not the same."
        : null;
  const canSave = Boolean(oldPassword) && isStrongPassword(newPassword) && repeated === newPassword && !problem;

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      await changePassword(oldPassword, newPassword);
      Alert.alert("Password changed", "You are signed out on your other devices.", [{ text: "Done", onPress: () => router.back() }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the password. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const shownError = error ?? problem;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen edges={["top", "bottom"]} header={<ScreenHeader back title="Change password" />}>
        <TextField label="Current password" icon="lock-closed-outline" secure value={oldPassword} onChangeText={setOldPassword} autoCapitalize="none" autoComplete="current-password" />
        <View style={{ gap: 10 }}>
          <TextField label="New password" icon="key-outline" secure value={newPassword} onChangeText={setNewPassword} autoCapitalize="none" autoComplete="new-password" />
          <View style={{ gap: 4 }}>
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(newPassword);
              const color = ok ? colors.status.success.fg : colors.mutedForeground;
              return (
                <View key={rule.label} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name={ok ? "checkmark-circle" : "ellipse-outline"} size={16} color={color} />
                  <Text variant="caption" color={color}>
                    {rule.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
        <TextField label="New password again" icon="key-outline" secure value={repeated} onChangeText={setRepeated} autoCapitalize="none" autoComplete="new-password" />

        {!!shownError && (
          <View accessibilityRole="alert" style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.error.bg }}>
            <Ionicons name="alert-circle" size={18} color={colors.destructive} />
            <Text color={colors.status.error.fg} style={{ flex: 1 }}>
              {shownError}
            </Text>
          </View>
        )}

        <Button label="Change password" loading={saving} disabled={!canSave} onPress={() => void save()} />
        <Text variant="caption" muted align="center">
          This signs you out on all your other devices.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}
