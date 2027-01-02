import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useQueryClient } from "@tanstack/react-query";
import { markNotificationReadApi } from "@/api/notification.api";
import { useAuth } from "@/context/AuthContext";
import { env } from "@/config/env";
import { notificationKeys } from "@/hooks/notifications";
import { syncPushSettings } from "@/hooks/push";
import { resolveNotificationTarget } from "@/lib/notifications";
import { canPush } from "@/lib/push";
import { usePreferences } from "@/lib/preferences";

interface PushData {
  kind?: "message" | "alert" | "preview";
  id?: string;
  link?: string;
  offeredCourseId?: string;
}

/** Everything about alerts on this phone while somebody is signed in. Shows nothing. */
export function PushManager() {
  return canPush ? <Manager /> : null;
}

function Manager() {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const { messageSound, messageTone, alertSound, alertTone, vibrate, mutedKinds } = usePreferences();

  // After signing in, and a moment after the last change in the settings
  useEffect(() => {
    const timer = setTimeout(() => void syncPushSettings(), 800);
    return () => clearTimeout(timer);
  }, [messageSound, messageTone, alertSound, alertTone, vibrate, mutedKinds]);

  // The user may have allowed notifications in the phone's settings, or be online again
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncPushSettings({ onlyIfOff: true });
    });
    return () => subscription.remove();
  }, []);

  // It says that something changed, so what the app shows is fetched again
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
      const data = request.content.data as PushData | null;
      if (data?.kind !== "alert") return;
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: [role === "TEACHER" ? "teacher" : "student"] });
    });
    return () => subscription.remove();
  }, [queryClient, role]);

  // A tapped alert opens what it is about, also when the app was closed
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!response || handled.current === response.notification.request.identifier) return;
    handled.current = response.notification.request.identifier;
    Notifications.clearLastNotificationResponse();

    const data = response.notification.request.content.data as PushData | null;
    if (data?.kind === "message" && data.offeredCourseId) {
      router.push(`/chat/${data.offeredCourseId}` as never);
    } else if (data?.kind === "alert" && data.link) {
      void queryClient.invalidateQueries();
      if (data.id) {
        void markNotificationReadApi(data.id)
          .then(() => queryClient.invalidateQueries({ queryKey: notificationKeys.all }))
          .catch(() => undefined);
      }
      const target = resolveNotificationTarget(data.link, role, env.webPortalUrl);
      // A page that exists only on the website: the list explains that
      router.push((target.kind === "app" ? target.href : "/notifications") as never);
    }
  }, [response, role, queryClient]);

  return null;
}
