export const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/** Decimal columns arrive as strings ("20.00"); never trust them to be numbers. */
export function toNumber(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toNumberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function getInitials(name?: string | null): string {
  return (
    (name ?? "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "S"
  );
}

/** "IN_PROGRESS" -> "In Progress" */
export function titleCase(value?: string | null): string {
  if (!value) return "Unknown";
  return value
    .trim()
    .replace(/[\s-]+/g, "_")
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/** Trims trailing zeros: 20 -> "20", "12.50" -> "12.5". */
export function formatNumber(value: number | string | null | undefined, digits = 2): string {
  const parsed = toNumberOrNull(value);
  if (parsed === null) return "-";
  return String(Number(parsed.toFixed(digits)));
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${Number(value.toFixed(digits))}%`;
}

/** "Computer Science and Engineering Discipline" -> "Computer Science and Engineering" */
export function cleanDisciplineName(name?: string | null): string {
  return name ? name.replace(/\s+discipline$/i, "").trim() : "";
}
