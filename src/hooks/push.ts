import { useSyncExternalStore } from "react";
import { getPreferences } from "@/lib/preferences";
import { canPush, syncPush, type PushStatus } from "@/lib/push";

let status: PushStatus = canPush ? "checking" : "unavailable";
const listeners = new Set<() => void>();
let running: Promise<void> | null = null;
let again = false;

function setStatus(next: PushStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

/** One at a time. A change during a run is picked up by one more run. */
export async function syncPushSettings({ onlyIfOff = false } = {}) {
  if (onlyIfOff && (status === "on" || status === "unavailable")) return;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      setStatus(await syncPush(getPreferences()));
    } while (again);
  })();
  try {
    await running;
  } finally {
    running = null;
  }
}

export const usePushStatus = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => status,
    () => status
  );
