import { courseAccents } from "@/theme/tokens";

/** A stable accent per course code, so a course keeps its colour everywhere. */
export function accentFor(code: string, scheme: "light" | "dark") {
  let hash = 0;
  for (let i = 0; i < code.length; i += 1) hash = (hash * 31 + code.charCodeAt(i)) | 0;
  const accent = courseAccents[Math.abs(hash) % courseAccents.length];
  return { color: accent.color, tint: scheme === "dark" ? accent.darkTint : accent.tint };
}
