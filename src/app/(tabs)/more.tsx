import { Alert, Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { env } from "@/config/env";
import { useStudentProfile } from "@/hooks/queries";
import { usePaymentConfig } from "@/hooks/payment";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { Avatar, Button, Card, ErrorState, Screen, ScreenHeader, SectionHeader, Skeleton, Text } from "@/components/ui";
import { cleanDisciplineName } from "@/lib/format";
import { formatIsoDate } from "@/lib/datetime";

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

export default function MoreScreen() {
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const profile = useStudentProfile();
  const { refreshing, onRefresh } = useRefresh(profile);
  const student = profile.data;
  const { enabled: paymentsEnabled } = usePaymentConfig();

  const confirmSignOut = () =>
    Alert.alert("Sign out?", "You'll need your student ID and password to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  return (
    <Screen header={<ScreenHeader title="More" />} onRefresh={onRefresh} refreshing={refreshing}>
      {profile.isPending ? (
        <Skeleton height={190} radius={24} />
      ) : profile.isLoadingError || !student ? (
        <ErrorState title="Couldn't load your profile" onRetry={() => void profile.refetch()} />
      ) : (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar name={student.user.name} uri={student.user.profileImage} size={60} />
            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={2}>
                {student.user.name}
              </Text>
              <Text muted>Student · {student.status ? student.status.charAt(0) + student.status.slice(1).toLowerCase() : "Unknown"}</Text>
            </View>
          </View>
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
            <Detail label="Student ID" value={student.studentId} />
            <Detail label="Discipline" value={cleanDisciplineName(student.discipline.name)} />
            <Detail label="Admission session" value={student.admissionSession} />
            <Detail label="Admitted" value={student.admissionDate ? formatIsoDate(student.admissionDate) : undefined} />
            <Detail label="Email" value={student.user.email} />
            <Detail label="Phone" value={student.user.phone} />
          </View>
        </Card>
      )}

      <View style={{ gap: 4 }}>
        <SectionHeader title="Academics" />
        <Card style={{ paddingVertical: 0 }}>
          <Row icon="megaphone-outline" label="Announcements" onPress={() => router.push("/announcements" as never)} />
          <Row icon="book-outline" label="Courses" onPress={() => router.push("/courses" as never)} />
          <Row icon="clipboard-outline" label="Assessments" onPress={() => router.push("/assessments" as never)} />
          <Row icon="time-outline" label="Upcoming classes" onPress={() => router.push("/upcoming-classes" as never)} />
          <Row icon="bus-outline" label="Bus tracking" onPress={() => router.push("/bus" as never)} />
          <Row icon="calendar-outline" label="Academic calendar" onPress={() => router.push("/calendar" as never)} />
          <Row icon="document-text-outline" label="Exam routine" onPress={() => router.push("/exam-routine" as never)} />
          <Row icon="create-outline" label="Term registration" onPress={() => router.push("/term-registration" as never)} last={!paymentsEnabled} />
          {paymentsEnabled && (
            <Row icon="receipt-outline" label="Payment slips" onPress={() => router.push("/payment-slips" as never)} last />
          )}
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
        KU UMS Student · v{Constants.expoConfig?.version ?? "1.0.0"}
      </Text>
    </Screen>
  );
}
