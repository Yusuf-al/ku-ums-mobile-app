import { Linking, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { env } from "@/config/env";
import { useTheme } from "@/theme/ThemeProvider";
import { Button, Text } from "@/components/ui";

/**
 * The web portal forces a password change (and email verification) on first
 * login. Those flows are not in this release, so students finish them there.
 */
export default function SetupRequiredScreen() {
  const { user, retry, signOut } = useAuth();
  const { colors, radius } = useTheme();

  const needsPassword = user?.isFirstPasswordChanged === false;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", padding: 24 }}>
      <View style={{ gap: 16, alignItems: "center" }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: radius["3xl"],
            backgroundColor: colors.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="shield-checkmark-outline" size={36} color={colors.accentForeground} />
        </View>
        <Text variant="title" align="center">
          Finish setting up your account
        </Text>
        <Text muted align="center">
          {needsPassword
            ? "Your initial password hasn't been changed yet. Change it on the web portal, then come back here."
            : "Your email address isn't verified yet. Verify it on the web portal, then come back here."}
        </Text>

        <View style={{ alignSelf: "stretch", gap: 10, marginTop: 8 }}>
          {!!env.webPortalUrl && (
            <Button
              label="Open web portal"
              icon="open-outline"
              onPress={() => void Linking.openURL(env.webPortalUrl)}
            />
          )}
          <Button label="I've finished, check again" variant="secondary" onPress={retry} />
          <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
        </View>
      </View>
    </SafeAreaView>
  );
}
