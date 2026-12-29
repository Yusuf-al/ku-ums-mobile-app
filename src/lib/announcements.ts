import type { Announcement, AnnouncementAuthority, AnnouncementScope } from "@/types/announcement";

/** Same wording as the web app's lib/announcement.utils.ts. */
export const SCOPE_LABELS: Record<AnnouncementScope, string> = {
  ADMISSION_SESSION: "Admission session",
  DISCIPLINE: "Discipline",
  SCHOOL: "School",
  UNIVERSITY: "University",
};

export const AUTHORITY_LABELS: Record<AnnouncementAuthority, string> = {
  STAFF: "Staff",
  DISCIPLINE_HEAD: "Discipline Head",
  SCHOOL_DEAN: "School Dean",
  SUPER_ADMIN: "Super Admin",
};

/** "Session 2025-2026 · Computer Science and Engineering Discipline" */
export function getAudience(a: Pick<Announcement, "scope" | "admissionSession" | "discipline" | "school">): string {
  if (a.scope === "UNIVERSITY") return "Whole university";
  if (a.scope === "SCHOOL") return a.school?.name ?? SCOPE_LABELS.SCHOOL;
  if (a.scope === "DISCIPLINE") return a.discipline?.name ?? SCOPE_LABELS.DISCIPLINE;
  return `Session ${a.admissionSession} · ${a.discipline?.name ?? "All disciplines"}`;
}

export const getAuthorLine = (a: Pick<Announcement, "author">) =>
  `${a.author.name}, ${AUTHORITY_LABELS[a.author.postedAs] ?? a.author.postedAs}`;

/** Where the same announcement opens on the web portal (attachments are downloaded there). */
export function webAnnouncementUrl(portalLoginUrl: string, role: "STUDENT" | "TEACHER", id: string): string | null {
  const origin = portalLoginUrl.match(/^https?:\/\/[^/]+/)?.[0];
  if (!origin) return null;
  return `${origin}/${role === "TEACHER" ? "teacher" : "student"}/dashboard/announcements?id=${encodeURIComponent(id)}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ---------- rich text ----------
// The backend keeps only what the web editor makes (announcement.content.ts); this turns that small
// HTML subset into blocks the app can draw without a web view.

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  href?: string;
  color?: string;
}

export type Block =
  | { type: "text"; runs: Run[]; heading?: 2 | 3 | 4; quote?: boolean; pre?: boolean; align?: "left" | "center" | "right" | "justify"; bullet?: string; indent: number }
  | { type: "rule" }
  | { type: "image"; src: string; alt: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", copy: "©" };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const value = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

const SAFE_HREF = /^(https?:|mailto:|tel:)/i;
const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;
const TAG = /<\/?([a-z0-9]+)((?:\s+[a-z-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/gi;

function attr(attrs: string, name: string): string | undefined {
  const match = attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  return value === undefined ? undefined : decodeEntities(value);
}

function styleValue(attrs: string, property: string): string | undefined {
  const style = attr(attrs, "style");
  return style?.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, "i"))?.[1]?.trim();
}

interface Frame {
  tag: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  href?: string;
  color?: string;
  align?: "left" | "center" | "right" | "justify";
  list?: { ordered: boolean; next: number };
}

const BLOCK_TAGS = new Set(["p", "h2", "h3", "h4", "blockquote", "pre", "li", "tr"]);

export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const stack: Frame[] = [];
  let runs: Run[] = [];
  let bullet: string | undefined;
  let listDepth = 0;

  const top = <K extends keyof Frame>(key: K): Frame[K] | undefined => {
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i][key] !== undefined) return stack[i][key];
    return undefined;
  };
  const inside = (tag: string) => stack.some((f) => f.tag === tag);

  const flush = () => {
    const trimmed = runs.filter((r) => r.text !== "");
    if (trimmed.length && trimmed.some((r) => r.text.trim() !== "")) {
      const first = trimmed[0];
      first.text = first.text.replace(/^\s+/, "");
      const last = trimmed[trimmed.length - 1];
      last.text = last.text.replace(/\s+$/, "");
      const heading = inside("h2") ? 2 : inside("h3") ? 3 : inside("h4") ? 4 : undefined;
      blocks.push({
        type: "text",
        runs: trimmed,
        heading,
        quote: inside("blockquote") || undefined,
        pre: inside("pre") || undefined,
        align: top("align"),
        bullet,
        indent: Math.max(0, listDepth - 1),
      });
    }
    runs = [];
    bullet = undefined;
  };

  const addText = (raw: string) => {
    const pre = inside("pre");
    const decoded = decodeEntities(pre ? raw : raw.replace(/\s+/g, " "));
    if (!decoded) return;
    runs.push({
      text: decoded,
      bold: top("bold"),
      italic: top("italic"),
      underline: top("underline"),
      strike: top("strike"),
      code: top("code") || pre || undefined,
      href: top("href"),
      color: top("color"),
    });
  };

  let last = 0;
  for (const match of html.matchAll(TAG)) {
    addText(html.slice(last, match.index));
    last = (match.index ?? 0) + match[0].length;

    const closing = match[0][1] === "/";
    const tag = match[1].toLowerCase();
    const attrs = match[2] ?? "";

    if (closing) {
      if (tag === "ul" || tag === "ol") listDepth = Math.max(0, listDepth - 1);
      if (BLOCK_TAGS.has(tag) || tag === "ul" || tag === "ol" || tag === "table") flush();
      if (tag === "td" || tag === "th") runs.push({ text: "   " });
      // pop to the matching open tag
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    if (tag === "br") {
      runs.push({ text: "\n" });
      continue;
    }
    if (tag === "hr") {
      flush();
      blocks.push({ type: "rule" });
      continue;
    }
    if (tag === "img") {
      const src = attr(attrs, "src");
      if (src && /^https:\/\//i.test(src)) {
        flush();
        blocks.push({ type: "image", src, alt: attr(attrs, "alt") ?? "" });
      }
      continue;
    }

    if (BLOCK_TAGS.has(tag) || tag === "ul" || tag === "ol" || tag === "table") flush();

    const frame: Frame = { tag };
    if (tag === "strong" || tag === "b" || tag === "h2" || tag === "h3" || tag === "h4" || tag === "th") frame.bold = true;
    if (tag === "em" || tag === "i") frame.italic = true;
    if (tag === "u") frame.underline = true;
    if (tag === "s") frame.strike = true;
    if (tag === "code") frame.code = true;
    if (tag === "a") {
      const href = attr(attrs, "href");
      if (href && SAFE_HREF.test(href.trim())) {
        frame.href = href.trim();
        frame.underline = true;
      }
    }
    const color = styleValue(attrs, "color");
    if (color && COLOR.test(color)) frame.color = color;
    const align = styleValue(attrs, "text-align");
    if (align && /^(left|center|right|justify)$/.test(align)) frame.align = align as Frame["align"];

    if (tag === "ul" || tag === "ol") {
      const start = tag === "ol" ? Number(attr(attrs, "start")) : 1;
      frame.list = { ordered: tag === "ol", next: Number.isFinite(start) && start > 0 ? start : 1 };
      listDepth += 1;
    }
    if (tag === "li") {
      const list = [...stack].reverse().find((f) => f.list)?.list;
      bullet = list?.ordered ? `${list.next}.` : "•";
      if (list) list.next += 1;
    }
    stack.push(frame);
  }
  addText(html.slice(last));
  flush();
  return blocks;
}

/** Plain text of a block list (used by tests and the share fallback). */
export const blocksToText = (blocks: Block[]) =>
  blocks
    .map((b) => (b.type === "text" ? `${b.bullet ? `${b.bullet} ` : ""}${b.runs.map((r) => r.text).join("")}` : b.type === "rule" ? "---" : b.alt))
    .join("\n");
