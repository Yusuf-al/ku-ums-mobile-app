import { PermissionsAndroid, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { sendLocationApi, startSharingApi, stopSharingApi } from "@/api/bus.api";
import { ApiError } from "@/lib/http";
import { EMPTY_FILTER, filterFix, isSendDue, type Fix, type GpsFilter } from "./gps";
import { isFixFresh, toLocationPayload } from "./rules";

/**
 * Sharing the bus position, outside React so it goes on when the screen is locked or another app is
 * open. On Android a foreground service with a permanent notification keeps the GPS and the app
 * running. It is started by the staff themselves, so "Allow while using the app" is enough.
 *
 * Android pauses JavaScript timers in the background. Everything that must work there is therefore
 * driven by the GPS readings and compares clock times.
 */
export type SharingPhase = "idle" | "starting" | "sharing" | "stopping";

export interface SharingState {
  phase: SharingPhase;
  error: string | null;
  fix: Fix | null;
  lastSentAt: number | null;
  sendProblem: string | null;
  needsSettings: boolean;
  /** True when it goes on with the screen locked. */
  background: boolean;
}

const TASK = "ku-ums-bus-location";
const KEEP_AWAKE_TAG = "bus-sharing";
const SEND_TIMEOUT_MS = 15_000;
const WEAK_GPS = "The GPS signal is weak. Keep the phone near a window.";

const IDLE: SharingState = {
  phase: "idle",
  error: null,
  fix: null,
  lastSentAt: null,
  sendProblem: null,
  needsSettings: false,
  background: false,
};

const GPS_OPTIONS = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 2_000,
  distanceInterval: 0,
} as const;

/** Expo Go has no foreground service, and iOS would need the "Always" permission. */
const canRunInBackground = Platform.OS === "android" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/* ---- state for the screen ---- */

let state = IDLE;
const listeners = new Set<() => void>();
const update = (patch: Partial<SharingState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};
export const getSharingState = () => state;
export const subscribeSharing = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/* ---- the running session ---- */

/** Goes up with every start and stop, so an answer that comes late cannot bring sharing back. */
let session = 0;
let active = false;
let filter: GpsFilter = EMPTY_FILTER;
let lastSentFix: Fix | null = null;
let lastAttemptAt = 0;
let inFlight: { controller: AbortController; since: number } | null = null;
let watch: Location.LocationSubscription | null = null;
let watchdog: ReturnType<typeof setInterval> | null = null;

async function send(fix: Fix) {
  const payload = toLocationPayload(fix);
  if (!payload) return;

  const mine = session;
  const request = { controller: new AbortController(), since: Date.now() };
  const options = { signal: request.controller.signal };
  inFlight = request;
  lastAttemptAt = request.since;
  try {
    try {
      await sendLocationApi(payload, options);
    } catch (e) {
      // The server stopped the sharing (a reset, a restart): start again once
      if (!(e instanceof ApiError) || e.status !== 409 || mine !== session) throw e;
      await startSharingApi();
      await sendLocationApi(payload, options);
    }
    if (mine !== session) return;
    lastSentFix = fix;
    update({ lastSentAt: Date.now(), sendProblem: null });
  } catch (e) {
    // Offline or slow: the next reading tries again. A refused phone ends the bus session itself.
    if (mine === session && inFlight === request) {
      update({ sendProblem: e instanceof Error ? e.message : "Could not send the location." });
    }
  } finally {
    if (inFlight === request) inFlight = null;
  }
}

function onReadings(readings: Location.LocationObject[]) {
  if (!active) return;

  let newest: Fix | null = null;
  for (const { coords, timestamp } of readings) {
    const result = filterFix(filter, {
      latitude: coords.latitude,
      longitude: coords.longitude,
      speed: coords.speed,
      heading: coords.heading,
      accuracy: coords.accuracy,
      time: timestamp,
    });
    filter = result.state;
    newest = result.accepted ?? newest;
  }

  const now = Date.now();
  if (!newest) {
    if (!filter.last || !isFixFresh(filter.last.time, now)) update({ sendProblem: WEAK_GPS });
    return;
  }
  update({ fix: newest });

  // Readings that waited in the background can be old. The newest one is what counts.
  if (!isFixFresh(newest.time, now) || !isSendDue(newest, lastSentFix, lastAttemptAt, now)) return;
  if (inFlight) {
    if (now - inFlight.since < SEND_TIMEOUT_MS) return;
    // The request's own timeout is a timer, which does not run in the background
    inFlight.controller.abort();
  }
  void send(newest);
}

// Must run when the app loads: Android hands the readings to this task by its name.
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error) {
    if (active) update({ sendProblem: error.message });
    return;
  }
  onReadings(data?.locations ?? []);
});

function begin(background: boolean) {
  session += 1;
  active = true;
  filter = EMPTY_FILTER;
  lastSentFix = null;
  lastAttemptAt = 0;
  // Only while the app is open: tells the staff when no reading comes in at all
  watchdog = setInterval(() => {
    const last = filter.last;
    if (last && !isFixFresh(last.time, Date.now())) update({ sendProblem: "Waiting for a GPS signal. Move to an open sky if this stays." });
  }, 5_000);
  update({ background });
}

async function stopTask() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch {
    // Not registered, or not available here (Expo Go)
  }
}

async function release() {
  session += 1;
  active = false;
  inFlight?.controller.abort();
  inFlight = null;
  if (watchdog) clearInterval(watchdog);
  watchdog = null;
  watch?.remove();
  watch = null;
  void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
  await stopTask();
}

async function startGps() {
  if (canRunInBackground) {
    await Location.startLocationUpdatesAsync(TASK, {
      ...GPS_OPTIONS,
      foregroundService: {
        notificationTitle: "Sharing the bus location",
        notificationBody: "Students and teachers can see this bus. Open the app to stop.",
        notificationColor: "#2E9BD6",
        // Swiping the app away ends the sharing instead of leaving it on unnoticed
        killServiceOnDestroy: true,
      },
    });
    return;
  }
  watch = await Location.watchPositionAsync(GPS_OPTIONS, (reading) => onReadings([reading]));
  void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
}

async function checkPermission() {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== "granted") {
    update({ needsSettings: !permission.canAskAgain });
    throw new Error("Location permission is needed to share the bus position.");
  }
  if (permission.android?.accuracy === "coarse") {
    update({ needsSettings: true });
    throw new Error('Turn on "Use precise location" for this app, or the bus shows in the wrong place.');
  }
  if (!(await Location.hasServicesEnabledAsync())) throw new Error("Turn on the phone's location (GPS) and try again.");

  if (canRunInBackground && Number(Platform.Version) >= 33) {
    // Sharing works without it too; the notification is then hidden
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => undefined);
  }
}

export async function startBusSharing() {
  if (state.phase !== "idle") return;
  update({ ...IDLE, phase: "starting" });
  const mine = session;
  let told = false;
  try {
    await checkPermission();
    if (mine !== session) return;
    await startSharingApi();
    told = true;
    if (mine !== session) return;
    begin(canRunInBackground);
    const running = session;
    await startGps();
    // Signed out while the GPS was starting
    if (running !== session) return void (await release());
    update({ phase: "sharing" });
  } catch (e) {
    if (active) await release();
    // Do not leave a "live" bus without a phone sending
    if (told) void stopSharingApi().catch(() => undefined);
    update({ phase: "idle", error: e instanceof Error ? e.message : "Could not start sharing." });
  }
}

export async function stopBusSharing() {
  if (state.phase !== "sharing") return;
  update({ phase: "stopping" });
  await release();
  try {
    await stopSharingApi();
    update(IDLE);
  } catch (e) {
    update({ ...IDLE, error: e instanceof Error ? e.message : "Could not tell the server. The bus shows as not live in a few minutes." });
  }
}

/** The bus session ended (sign-out, phone revoked): stop at once, without asking the server. */
export async function endBusSharing() {
  await release();
  update(IDLE);
}

/** The app was closed while sharing and is open again: Android starts the task again, so go on. */
export async function resumeBusSharing() {
  if (!canRunInBackground || state.phase !== "idle") return;
  const mine = session;
  const running = await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
  if (!running || mine !== session || state.phase !== "idle") return;
  begin(true);
  update({ phase: "sharing" });
}
