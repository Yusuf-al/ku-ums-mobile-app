import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { removePushDeviceApi, savePushDeviceApi } from "@/api/notification.api";
import type { Preferences } from "./preferences";
import { channelId, isOurChannel, type AlertSource, type Tone } from "./tones";

/**
 * on           alerts arrive on this phone
 * denied       the user said no to notifications: only the phone's settings can change that
 * unavailable  this build cannot receive alerts (Expo Go, a browser, or Firebase is not set up)
 * failed       the server could not be reached; tried again later
 */
export type PushStatus = "checking" | "on" | "denied" | "unavailable" | "failed";

/** Expo Go cannot receive push alerts on Android, a browser not at all. */
export const canPush = Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/** The chat room on the screen now: its own messages make no sound and show no banner. */
let openChat: string | null = null;
export const setOpenChat = (offeredCourseId: string | null) => {
  openChat = offeredCourseId;
};

if (canPush) {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const data = request.content.data as { kind?: string; offeredCourseId?: string } | null;
      const show = !(data?.kind === "message" && openChat !== null && data.offeredCourseId === openChat);
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
}

const toneOf = (source: AlertSource, prefs: Preferences): Tone | null =>
  source === "message" ? (prefs.messageSound ? prefs.messageTone : null) : prefs.alertSound ? prefs.alertTone : null;

async function createChannel(source: AlertSource, tone: Tone | null, vibrate: boolean): Promise<string> {
  const id = channelId(source, tone, vibrate);
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(id, {
      name: source === "message" ? "Chat messages" : "Notifications",
      importance: AndroidImportance.HIGH,
      sound: tone ? `${tone}.wav` : null,
      enableVibrate: vibrate,
      vibrationPattern: vibrate ? [0, 250, 200, 250] : null,
    });
  }
  return id;
}

/** Only the two channels in use stay, so the phone's own settings page is not full of old ones. */
async function removeOldChannels(keep: string[]) {
  if (Platform.OS !== "android") return;
  const channels = await Notifications.getNotificationChannelsAsync();
  await Promise.all(
    channels.filter(({ id }) => isOurChannel(id) && !keep.includes(id)).map(({ id }) => Notifications.deleteNotificationChannelAsync(id))
  );
}

async function hasPermission(ask: boolean) {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  return ask && now.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

let token: string | null = null;

async function getToken() {
  if (token) return token;
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  return token;
}

/** Makes this phone ring as the settings say, and tells the server about it. */
export async function syncPush(prefs: Preferences): Promise<PushStatus> {
  if (!canPush) return "unavailable";

  const messageTone = toneOf("message", prefs);
  const alertTone = toneOf("alert", prefs);
  try {
    // Android 13 asks for permission only when a channel exists
    const channels = [await createChannel("message", messageTone, prefs.vibrate), await createChannel("alert", alertTone, prefs.vibrate)];
    if (!(await hasPermission(true))) return "denied";

    let current: string;
    try {
      current = await getToken();
    } catch (error) {
      // No Firebase in this build. Without internet it fails too, and is tried again
      return /FirebaseApp|fcm-credentials/i.test(String(error)) ? "unavailable" : "failed";
    }
    await savePushDeviceApi({ token: current, messageTone, alertTone, vibrate: prefs.vibrate, mutedKinds: prefs.mutedKinds });
    // Only now: until the server knew the new choice, it still used the old channels
    await removeOldChannels(channels);
    return "on";
  } catch {
    return "failed";
  }
}

/** On signing out. Best effort: the server also forgets phones whose session ended. */
export async function stopPush() {
  if (!canPush) return;
  const old = token;
  token = null;
  await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
  if (old) await removePushDeviceApi(old).catch(() => undefined);
}

/** Plays a ringtone exactly as an alert would, by showing one. */
export async function previewTone(source: AlertSource, tone: Tone | null, vibrate: boolean): Promise<boolean> {
  if (!canPush) return false;
  try {
    const id = await createChannel(source, tone, vibrate);
    if (!(await hasPermission(true))) return false;
    await Notifications.dismissAllNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: source === "message" ? "CSE-2101 · Your teacher" : "Notification",
        body: source === "message" ? "This is how a chat message sounds." : "This is how a notification sounds.",
        sound: tone ? `${tone}.wav` : false,
        data: { kind: "preview" },
      },
      trigger: Platform.OS === "android" ? { channelId: id } : null,
    });
    return true;
  } catch {
    return false;
  }
}
