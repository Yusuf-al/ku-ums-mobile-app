// Run once from the project folder: node scripts/enable-push.mjs
// Adds the ringtones, the alert icon and Firebase to app.json. Everything else in the file is kept.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const PACKAGE = "bd.ac.ku.ums.student";
const config = JSON.parse(readFileSync("app.json", "utf8").replace(/^\uFEFF/, ""));
const { expo } = config;

const nameOf = (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin);
const setPlugin = (plugin) => {
  const index = expo.plugins.findIndex((item) => nameOf(item) === nameOf(plugin));
  if (index >= 0) expo.plugins[index] = plugin;
  else expo.plugins.push(plugin);
};

expo.plugins ??= [];
setPlugin([
  "expo-notifications",
  {
    icon: "./assets/notification-icon.png",
    color: "#0080B0",
    defaultChannel: "alert-chime-vibrate",
    sounds: readdirSync("assets/sounds").filter((file) => file.endsWith(".wav")).map((file) => `./assets/sounds/${file}`),
  },
]);
setPlugin("./plugins/keep-sounds.js");

const file = "google-services.json";
expo.android ??= {};
if (existsSync(file)) {
  const names = (JSON.parse(readFileSync(file, "utf8")).client ?? []).map((c) => c.client_info?.android_client_info?.package_name);
  if (!names.includes(PACKAGE)) {
    console.error(`${file} is for another app (${names.join(", ")}). In Firebase, add an Android app with the package name ${PACKAGE}.`);
    process.exit(1);
  }
  expo.android.googleServicesFile = `./${file}`;
}

writeFileSync("app.json", `${JSON.stringify(config, null, 2)}\n`);
console.log("app.json updated: ringtones and alerts are on.");
if (!expo.android.googleServicesFile) {
  console.log(`${file} was not found next to app.json, so alerts cannot arrive yet. Put it there and run this script again.`);
}
