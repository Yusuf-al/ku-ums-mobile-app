const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { withDangerousMod } = require("expo/config-plugins");

/**
 * The release build removes files that no code names. The ringtones are found by a name that is
 * only known while the app runs, so without this they could be removed and alerts would be silent.
 */
module.exports = (config) =>
  withDangerousMod(config, [
    "android",
    (mod) => {
      const folder = join(mod.modRequest.platformProjectRoot, "app/src/main/res/raw");
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, "keep_sounds.xml"),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@raw/*" />\n'
      );
      return mod;
    },
  ]);
