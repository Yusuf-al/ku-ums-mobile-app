import { Platform } from "react-native";
import { dehydrate, hydrate, type DehydratedState, type Query, type QueryClient } from "@tanstack/react-query";
import { File, Paths } from "expo-file-system";
import { ApiError } from "./http";
import type { UserData } from "@/types/auth";

// What was loaded last is kept in a file of the app, so the timetable, exam routine, results and
// calendar open without internet. Other apps cannot read it, and signing out deletes it.

const VERSION = 1;
const SAVE_DELAY_MS = 1_000;

const KEPT: Record<string, string[]> = {
  student: ["profile", "registered-courses", "class-schedule", "daily-attendance", "average-attendance", "assessments", "exam-routine", "results"],
  teacher: ["profile", "schedule", "assigned-courses"],
  calendar: ["days"],
};

export const isKeptOffline = (queryKey: readonly unknown[]) => Boolean(KEPT[String(queryKey[0])]?.includes(String(queryKey[1])));

interface Saved {
  version: number;
  user: UserData;
  state: DehydratedState;
}

// The document folder: unlike the cache folder, the phone never empties it on its own
const savedFile = () => new File(Paths.document, "offline.json");
const supported = Platform.OS !== "web";

let owner: UserData | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const keep = (query: Query) => query.state.data !== undefined && isKeptOffline(query.queryKey);

function save(client: QueryClient) {
  timer = null;
  if (!owner) return;
  try {
    const state = dehydrate(client, {
      shouldDehydrateQuery: keep,
      shouldDehydrateMutation: () => false,
    });
    // A failed refresh keeps the good data, so store it as good data. Invalidated: after a restart
    // it shows at once and is refreshed right away, however new it is
    state.queries.forEach((query) => {
      query.state = { ...query.state, status: "success", error: null, fetchStatus: "idle", fetchFailureCount: 0, fetchFailureReason: null, isInvalidated: true };
      delete query.promise;
    });
    const file = savedFile();
    if (!file.exists) file.create();
    file.write(JSON.stringify({ version: VERSION, user: owner, state } satisfies Saved));
  } catch {
    // A full phone must not break the app. The next change tries again.
  }
}

/** Saves after every change, at most once a second. Call it once. */
export function startOfflineStore(client: QueryClient) {
  if (!supported) return () => undefined;
  // Kept in memory as long as the app runs, also when no screen shows it
  Object.keys(KEPT).forEach((group) => client.setQueryDefaults([group], { gcTime: Infinity }));

  const stop = client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || !isKeptOffline(event.query.queryKey)) return;
    timer ??= setTimeout(() => save(client), SAVE_DELAY_MS);
  });
  return () => {
    stop();
    if (timer) clearTimeout(timer);
    timer = null;
  };
}

/** From now on the data belongs to this user. */
export function setOfflineOwner(user: UserData, client: QueryClient) {
  owner = user;
  if (supported) timer ??= setTimeout(() => save(client), SAVE_DELAY_MS);
}

/** Puts the saved data back. Returns whose it is, or null when there is none. */
export function restoreOffline(client: QueryClient): UserData | null {
  if (!supported) return null;
  try {
    const file = savedFile();
    if (!file.exists) return null;
    const saved = JSON.parse(file.textSync()) as Saved;
    if (saved.version !== VERSION || !saved.user?.role) return null;
    hydrate(client, saved.state, { defaultOptions: { queries: { gcTime: Infinity } } });
    owner = saved.user;
    return saved.user;
  } catch {
    return null;
  }
}

export function clearOffline() {
  owner = null;
  if (timer) clearTimeout(timer);
  timer = null;
  if (!supported) return;
  try {
    const file = savedFile();
    if (file.exists) file.delete();
  } catch {
    // Nothing was saved
  }
}

export const isNetworkError = (error: unknown) => error instanceof ApiError && error.isNetwork;
