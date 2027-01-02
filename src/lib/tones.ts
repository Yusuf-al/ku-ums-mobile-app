/** Files in assets/sounds. The backend accepts the same names (notification.push.ts). */
export const TONES = [
  { id: "chime", label: "Chime" },
  { id: "bell", label: "Bell" },
  { id: "pop", label: "Pop" },
  { id: "marimba", label: "Marimba" },
  { id: "knock", label: "Knock" },
] as const;
export type Tone = (typeof TONES)[number]["id"];

export type AlertSource = "message" | "alert";

export const toneLabel = (tone: Tone) => TONES.find((t) => t.id === tone)?.label ?? tone;

/** Kinds of alerts that can be switched off one by one. Same names as the backend. */
export const ALERT_KINDS = [
  { id: "MESSAGES", label: "Chat messages", icon: "chatbubbles-outline" },
  { id: "CLASSES", label: "Cancelled and moved classes", icon: "calendar-outline" },
  { id: "RESULTS", label: "Results", icon: "trophy-outline" },
  { id: "EXAMS", label: "Exam routine", icon: "document-text-outline" },
  { id: "ANNOUNCEMENTS", label: "Announcements", icon: "megaphone-outline" },
  { id: "REGISTRATION", label: "Term registration", icon: "create-outline" },
  { id: "ASSESSMENTS", label: "Assessments and reminders", icon: "clipboard-outline" },
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number]["id"];

/**
 * On Android the sound belongs to a channel and can never be changed afterwards, so every choice
 * has its own channel. The backend builds the same name (soundOf in notification.push.ts).
 */
export const channelId = (source: AlertSource, tone: Tone | null, vibrate: boolean) =>
  `${source}-${tone ?? "none"}-${vibrate ? "vibrate" : "still"}`;

export const isOurChannel = (id: string) => /^(message|alert)-[a-z]+-(vibrate|still)$/.test(id);
