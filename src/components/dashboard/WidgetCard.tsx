import {
  AlertTriangle, ArrowDownToLine, ArrowUpToLine, Check, Code2, GripVertical, Info, MoreHorizontal, Palette,
  PenLine, Shapes, StretchHorizontal, Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ChartType, EditOp, Widget } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ChartContent } from "./ChartContent";
import { KpiContent } from "./KpiContent";
import { TableContent } from "./TableContent";

const TYPE_LABEL: Record<string, string> = {
  bar: "Bar", horizontal_bar: "Ranking", line: "Trend", area: "Trend", pie: "Share", scatter: "Correlation",
  histogram: "Distribution", heatmap: "Heatmap", map: "Map", table: "Table",
};
/** Names in the "Chart type" menu */
export const TYPE_NAME: Record<ChartType, string> = {
  bar: "Bar chart", horizontal_bar: "Horizontal bars", pie: "Pie chart", line: "Line chart", area: "Area chart",
  scatter: "Scatter plot", histogram: "Histogram", heatmap: "Heatmap", map: "Map", table: "Table",
};
const WIDTHS = [
  { label: "Small", value: "small", cols: 4 }, { label: "Medium", value: "medium", cols: 6 },
  { label: "Large", value: "large", cols: 8 }, { label: "Full width", value: "full", cols: 12 },
] as const;
/** Extra swatches next to the theme colours */
const SWATCHES = ["#ef4444", "#f97316", "#eab308", "#16a34a", "#14b8a6", "#0ea5e9", "#2563eb", "#6366f1", "#9333ea", "#ec4899", "#64748b", "#1f2937"];

export interface DragProps {
  dragging: boolean;
  over: boolean;
  onDragStart: () => void;
  onDragEnter: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export function WidgetCard({ w, onEdit, onRemove, themeColors, drag }: {
  w: Widget;
  onEdit: (op: EditOp) => void;
  onRemove: () => void;
  themeColors: string[];
  drag?: DragProps;
}) {
  const [showSql, setShowSql] = useState(false);
  const [armed, setArmed] = useState(false); // drag only from the handle (Plotly uses mouse drags for zoom)
  const [renaming, setRenaming] = useState(false);
  const isKpi = w.type === "kpi";
  const L = w.layout;
  const color = w.style?.color;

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

  const handle = drag && (
    <button
      className="-ml-1 cursor-grab touch-none text-muted-foreground/60 opacity-0 group-hover:opacity-100 hover:text-foreground active:cursor-grabbing"
      aria-label="Drag to move" title="Drag to move"
      onPointerDown={() => setArmed(true)} onPointerUp={() => setArmed(false)}
    >
      <GripVertical className="size-4" />
    </button>
  );

  return (
    <div
      data-kind={isKpi ? "kpi" : "chart"}
      data-widget-id={w.id}
      draggable={!!drag && armed}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", w.id); drag?.onDragStart(); }}
      onDragEnter={(e) => { e.preventDefault(); drag?.onDragEnter(); }}
      onDragOver={(e) => { if (drag) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
      onDrop={(e) => { e.preventDefault(); drag?.onDrop(); }}
      onDragEnd={() => { setArmed(false); drag?.onDragEnd(); }}
      className={cn(
        "group relative flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground shadow-xs transition-[box-shadow,opacity] hover:shadow-md",
        isKpi ? "min-h-[92px] px-4 py-3" : "px-3.5 pt-3 pb-2",
        drag?.dragging && "opacity-40",
        drag?.over && !drag.dragging && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
      style={{
        ...(isKpi ? {} : { gridColumn: `${L.x + 1} / span ${L.w}`, gridRow: `${L.y + 1} / span ${L.h}` }),
        ...(color ? { borderTopColor: color, borderTopWidth: 3 } : {}),
      }}
    >
      <div className={cn("flex items-start gap-2", isKpi && "absolute top-1.5 right-1.5")}>
        {!isKpi && handle}
        {!isKpi && (
          <div className="min-w-0 flex-1">
            {renaming ? (
              <RenameInput value={w.title} onDone={(t) => { setRenaming(false); if (t && t !== w.title) onEdit({ op: "rename", widget: w.id, title: t }); }} />
            ) : (
              <h3 className="truncate text-sm font-semibold" title={`${w.title} — double-click to rename`} onDoubleClick={() => setRenaming(true)}>{w.title}</h3>
            )}
            <p className="truncate text-[11px] text-muted-foreground" title={w.description ?? undefined}>
              {w.description || TYPE_LABEL[w.type] || w.type}
            </p>
          </div>
        )}
        {isKpi && handle}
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
          <DropdownMenuContent align="end" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
            {!!w.alt_types?.length && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger><Shapes /> Chart type</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuItem disabled><Check /> {TYPE_NAME[w.type as ChartType] ?? w.type}</DropdownMenuItem>
                  {w.alt_types.map((t) => (
                    <DropdownMenuItem key={t} onSelect={() => onEdit({ op: "set_type", widget: w.id, type: t })}>
                      <span className="size-4" /> {TYPE_NAME[t]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            <DropdownMenuSub>
              <DropdownMenuSubTrigger><Palette /> Colour</DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-52 p-2">
                <p className="mb-1.5 text-[11px] text-muted-foreground">Theme</p>
                <SwatchRow colors={themeColors.slice(0, 6)} current={color} onPick={(c) => onEdit({ op: "set_color", widget: w.id, color: c })} />
                <p className="mt-2 mb-1.5 text-[11px] text-muted-foreground">More</p>
                <SwatchRow colors={SWATCHES} current={color} onPick={(c) => onEdit({ op: "set_color", widget: w.id, color: c })} />
                {color && (
                  <DropdownMenuItem className="mt-1.5" onSelect={() => onEdit({ op: "set_color", widget: w.id, color: null })}>
                    Use theme colour
                  </DropdownMenuItem>
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            {!isKpi && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger><StretchHorizontal /> Width</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {WIDTHS.map((o) => (
                    <DropdownMenuItem key={o.value} onSelect={() => onEdit({ op: "resize", widget: w.id, width: o.value })}>
                      {(L.picked_w ?? L.w) === o.cols ? <Check /> : <span className="size-4" />} {o.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {!isKpi && <DropdownMenuItem onSelect={() => setRenaming(true)}><PenLine /> Rename</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => onEdit({ op: "move", widget: w.id, to: "top" })}><ArrowUpToLine /> Move to start</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onEdit({ op: "move", widget: w.id, to: "bottom" })}><ArrowDownToLine /> Move to end</DropdownMenuItem>
            <DropdownMenuSeparator />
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

function SwatchRow({ colors, current, onPick }: { colors: string[]; current?: string; onPick: (c: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {colors.map((c) => (
        <DropdownMenuItem key={c} asChild onSelect={() => onPick(c)}>
          <button
            className={cn("size-6 justify-center rounded-full p-0 ring-offset-2 ring-offset-popover focus:ring-2 focus:ring-ring", current === c && "ring-2 ring-foreground")}
            style={{ backgroundColor: c }} aria-label={`Colour ${c}`} title={c}
          >
            {current === c && <Check className="size-3.5 !text-white" />}
          </button>
        </DropdownMenuItem>
      ))}
    </div>
  );
}

function RenameInput({ value, onDone }: { value: string; onDone: (title: string | null) => void }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const finish = (t: string | null) => {
    if (done.current) return; // Enter then blur
    done.current = true;
    onDone(t);
  };
  useEffect(() => {
    const t = setTimeout(() => { ref.current?.focus(); ref.current?.select(); }, 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <input
      ref={ref} value={text} maxLength={80} aria-label="Chart title"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => finish(text.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(text.trim() || null);
        if (e.key === "Escape") finish(null);
      }}
      className="w-full rounded-sm border bg-background px-1 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring/40"
    />
  );
}
