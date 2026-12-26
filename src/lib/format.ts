import type { ValueFormat } from "@/lib/api";

/**
 * Format a value for display. compact=true → 2.4M style for big numbers.
 * scale = what one stored unit stands for (1e6 when the column is "in millions").
 */
export function formatValue(raw: unknown, format: ValueFormat | undefined = "number", compact = true, scale = 1): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  if (typeof raw !== "number") return String(raw);
  const v = scale !== 1 && format !== "percent" ? raw * scale : raw;
  if (format === "percent") return `${(v * 100).toFixed(Math.abs(v) < 0.1 ? 2 : 1)}%`;
  const big = compact && Math.abs(v) >= 100_000;
  return new Intl.NumberFormat("en", {
    notation: big ? "compact" : "standard",
    maximumFractionDigits: big ? 1 : 2,
  }).format(v);
}

/** "Box Office (M)" → "Box Office" once numbers have been scaled to real units. */
export function stripUnit(label: string | undefined): string | undefined {
  return label?.replace(/\s*[([]\s*[$€£₹]?\s*(k|m|mm|mn|mil|mio|b|bn|thousands?|millions?|billions?)\s*[)\]]/i, "")
    .replace(/[\s_]+(in[\s_]+)?(thousands|millions?|billions?)$/i, "");
}

export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  const i = bytes ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3) : 0;
  return `${+(bytes / 1024 ** i).toFixed(i > 1 ? 1 : 0)} ${units[i]}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const DOMAINS = [
  "finance", "sales", "retail", "ecommerce", "marketing", "entertainment", "gaming",
  "healthcare", "education", "hr", "logistics", "real estate", "sports", "other",
] as const;
