import { Alert, Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { env } from "@/config/env";
import { useTeacherProfile } from "@/hooks/teacher";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { Avatar, Button, Card, ErrorState, Screen, ScreenHeader, SectionHeader, Skeleton, Text } from "@/components/ui";
import { titleCase } from "@/lib/format";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function Row({ icon, label, onPress, last }: { icon: IconName; label: string; onPress: () => void; last?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 6 }}>
      <Text muted>{label}</Text>
      <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

export default function TeacherMoreScreen() {
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const profile = useTeacherProfile();
  const { refreshing, onRefresh } = useRefresh(profile);
  const teacher = profile.data;

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "You'll need your ID and password to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  return (
    <Screen header={<ScreenHeader title="More" />} onRefresh={onRefresh} refreshing={refreshing}>
      {profile.isPending ? (
        <Skeleton height={190} radius={24} />
      ) : profile.isLoadingError || !teacher ? (
        <ErrorState title="Couldn't load your profile" onRetry={() => void profile.refetch()} />
      ) : (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar name={teacher.user.name} uri={teacher.user.profileImage} size={60} />
            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={2}>
                {teacher.user.name}
              </Text>
              <Text muted>{teacher.designation ? titleCase(teacher.designation) : "Teacher"}</Text>
            </View>
          </View>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
            <Detail label="Employee ID" value={teacher.employeeOId} />
            <Detail label="Discipline" value={teacher.discipline.name.replace(/\s+discipline$/i, "")} />
            <Detail label="School" value={teacher.school?.name} />
            <Detail label="Office" value={teacher.officeLocation} />
            <Detail label="Email" value={teacher.user.email} />
            <Detail label="Phone" value={teacher.user.phone} />
          </View>
        </Card>
      )}

      <View style={{ gap: 4 }}>
        <SectionHeader title="Teaching" />
        <Card style={{ paddingVertical: 0 }}>
          <Row icon="megaphone-outline" label="Announcements" onPress={() => router.push("/announcements" as never)} />
          <Row icon="chatbubbles-outline" label="Course chat" onPress={() => router.push("/chat" as never)} />
          <Row icon="add-circle-outline" label="New assessment" onPress={() => router.push("/teacher/create-assessment" as never)} />
          <Row icon="bus-outline" label="Bus tracking" onPress={() => router.push("/bus" as never)} />
          <Row icon="sunny-outline" label="Academic calendar" onPress={() => router.push("/calendar" as never)} />
          <Row icon="calendar-outline" label="Class schedule" onPress={() => router.push("/teacher/schedule" as never)} last />
        </Card>
      </View>

      <Card style={{ paddingVertical: 0 }}>
        <Row icon="settings-outline" label="Settings" onPress={() => router.push("/settings" as never)} last />
      </Card>

      {!!env.webPortalUrl && (
        <Card style={{ paddingVertical: 0 }}>
          <Row icon="globe-outline" label="Open web portal" onPress={() => void Linking.openURL(env.webPortalUrl)} last />
        </Card>
      )}

      <Button label="Sign out" icon="log-out-outline" variant="destructive" onPress={confirmSignOut} />

      <Text variant="caption" muted align="center">
        KU UMS Teacher · v{Constants.expoConfig?.version ?? "1.0.0"}
      </Text>
    </Screen>
  );
}
