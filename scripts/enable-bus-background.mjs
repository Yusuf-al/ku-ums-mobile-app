// Run once from the project folder: node scripts/enable-bus-background.mjs
// Turns on background location sharing for bus staff in app.json. Everything else in the file is kept.
import { readFileSync, writeFileSync } from "node:fs";

const config = JSON.parse(readFileSync("app.json", "utf8").replace(/^\uFEFF/, ""));
const { expo } = config;

const PERMISSIONS = [
  "android.permission.ACCESS_COARSE_LOCATION",
  "android.permission.ACCESS_FINE_LOCATION",
  // Android 13+: without it the "sharing location" notification is hidden
  "android.permission.POST_NOTIFICATIONS",
];
expo.android ??= {};
expo.android.permissions = [...new Set([...(expo.android.permissions ?? []), ...PERMISSIONS])];

const isLocation = (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === "expo-location";
expo.plugins ??= [];
const index = expo.plugins.findIndex(isLocation);
const current = index >= 0 && Array.isArray(expo.plugins[index]) ? expo.plugins[index][1] : {};
const location = [
  "expo-location",
  {
    ...current,
    locationWhenInUsePermission:
      "Bus staff share the bus position with students and teachers. Students and teachers can see their own position on the bus map; it stays on the phone.",
    isAndroidForegroundServiceEnabled: true,
    androidForegroundServiceIcon: "./assets/bus/notification-bus.png",
  },
];
if (index >= 0) expo.plugins[index] = location;
else expo.plugins.push(location);

writeFileSync("app.json", `${JSON.stringify(config, null, 2)}\n`);
console.log("app.json updated: bus staff can share the location in the background.");
