import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/theme/ThemeProvider";
import { Button, ErrorState } from "@/components/ui";

/** Shown when a saved session could not be verified because the server is unreachable. */
export function BootError() {
  const { retry, signOut } = useAuth();
  const { colors } = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: "center", padding: 20 }}>
      <View style={{ gap: 12 }}>
        <ErrorState
          title="Can't reach the server"
          message="Your session is saved. Check your connection and try again."
          onRetry={retry}
        />
        <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
      </View>
    </SafeAreaView>
  );
}
