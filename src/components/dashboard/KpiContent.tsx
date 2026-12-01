import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { KpiWidget } from "@/lib/api";
import { formatValue } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { mix } from "./figures";
import { useThemeColors } from "./palette";

/** Big number (or the "who/what/when" label), with value / % change underneath. */
export function KpiContent({ w }: { w: KpiWidget }) {
  const d = w.data!;
  const hasLabel = d.label !== null && d.label !== undefined && d.label !== "";
  const main = hasLabel ? String(d.label) : formatValue(d.value, w.format, true, w.scale);
  const secondary = hasLabel ? formatValue(d.value, w.format, (w.scale ?? 1) > 1, w.scale) : w.subtitle;
  const change = d.change_pct;
  // own colour > dashboard theme colour > app primary (chat answers have no theme)
  const { theme } = useTheme();
  const themeColors = useThemeColors();
  const base = w.style?.color ?? themeColors?.[0];
  const accent = base && theme === "dark" ? mix(base, "#ffffff", 0.2) : base;

  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center">
      <div className="truncate text-[1.65rem] leading-tight font-semibold tracking-tight tabular-nums" title={main}>{main}</div>
      <div className={cn("truncate text-xs font-medium", !accent && "text-primary/90")} style={accent ? { color: accent } : undefined} title={w.title}>{w.title}</div>
      {(secondary || (change !== undefined && change !== null)) && (
        <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
          {secondary && <span className="truncate">{secondary}</span>}
          {change !== undefined && change !== null && (
            <span className={cn("inline-flex shrink-0 items-center font-medium", change >= 0 ? "text-success" : "text-destructive")}>
              {change >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {Math.abs(change)}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
