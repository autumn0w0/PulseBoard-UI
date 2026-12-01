import { AlertTriangle, Code2, Info, MoreHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Widget } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ChartContent } from "./ChartContent";
import { KpiContent } from "./KpiContent";
import { TableContent } from "./TableContent";

const TYPE_LABEL: Record<string, string> = {
  bar: "Bar", horizontal_bar: "Ranking", line: "Trend", area: "Trend", pie: "Share", scatter: "Correlation",
  histogram: "Distribution", heatmap: "Heatmap", map: "Map", table: "Table",
};

export function WidgetCard({ w, onRemove }: { w: Widget; onRemove: () => void }) {
  const [showSql, setShowSql] = useState(false);
  const isKpi = w.type === "kpi";
  const L = w.layout;

  let body: React.ReactNode;
  if (w.error || !w.data) {
    body = <div className="flex flex-1 items-center gap-2 text-sm text-destructive"><AlertTriangle className="size-4" /> {w.error ?? "No data"}</div>;
  } else if (w.type === "kpi") {
    body = <KpiContent w={w} />;
  } else if (w.type === "table") {
    body = <TableContent w={w} />;
  } else {
    body = <ChartContent w={w} />;
  }

  return (
    <div
      data-kind={isKpi ? "kpi" : "chart"}
      data-widget-id={w.id}
      className={cn("group relative flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground shadow-xs transition-shadow hover:shadow-md", isKpi ? "min-h-[92px] px-4 py-3" : "px-3.5 pt-3 pb-2")}
      style={isKpi ? undefined : { gridColumn: `${L.x + 1} / span ${L.w}`, gridRow: `${L.y + 1} / span ${L.h}` }}
    >
      <div className={cn("flex items-start gap-2", isKpi && "absolute top-1.5 right-1.5")}>
        {!isKpi && (
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold" title={w.title}>{w.title}</h3>
            <p className="truncate text-[11px] text-muted-foreground" title={w.description ?? undefined}>
              {w.description || TYPE_LABEL[w.type] || w.type}
            </p>
          </div>
        )}
        {!isKpi && w.description && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground" aria-label="About this chart"><Info className="size-4" /></button>
            </TooltipTrigger>
            <TooltipContent>{w.description}</TooltipContent>
          </Tooltip>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="-mt-1 -mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100" aria-label="Widget actions">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {w.sql && <DropdownMenuItem onSelect={() => setShowSql((s) => !s)}><Code2 /> {showSql ? "Hide" : "Show"} SQL</DropdownMenuItem>}
            <DropdownMenuItem variant="destructive" onSelect={onRemove}><Trash2 /> Remove from dashboard</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className={cn("flex min-h-0 flex-1 flex-col", !isKpi && "mt-1")}>{body}</div>
      {showSql && w.sql && (
        <pre className="absolute inset-x-2 bottom-2 z-10 max-h-[60%] overflow-auto rounded-md bg-slate-950 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200 shadow-lg">
          {w.sql}
        </pre>
      )}
    </div>
  );
}
