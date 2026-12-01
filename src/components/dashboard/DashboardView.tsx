import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Loader2, Palette, Sparkles, Undo2, Wand2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError, type Dashboard, type EditOp, type EditResult, type Widget } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PALETTE } from "./figures";
import { ThemeColorsContext } from "./palette";
import { WidgetCard } from "./WidgetCard";

const SOURCE: Record<string, string> = {
  llm: "Designed by AI",
  "llm+rules": "Designed by AI (+ rules)",
  rules: "Built with rules (AI unavailable)",
  chat: "Built from chat",
};

/** Instant local preview for edits that don't need new data; everything else waits for the refetch. */
function preview(d: Dashboard, op: EditOp): Dashboard {
  const patch = (fn: (w: Widget) => Widget) => ({
    ...d, widgets: d.widgets.map((w) => ("widget" in op && w.id === op.widget ? fn(w) : w)),
  });
  switch (op.op) {
    case "set_color":
      return patch((w) => ({ ...w, style: op.color ? { ...w.style, color: op.color } : {} }));
    case "rename":
      return patch((w) => ({ ...w, title: op.title }));
    case "remove":
      return { ...d, widgets: d.widgets.filter((w) => w.id !== op.widget) };
    case "set_palette":
      return { ...d, theme: { palette: op.palette, colors: d.palettes[op.palette] ?? d.theme.colors } };
    default:
      return d;
  }
}

export function DashboardView({ projectId, debug }: { projectId: string; debug: boolean }) {
  const qc = useQueryClient();
  const key = ["dashboard", projectId, debug];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => api.dashboard(projectId, debug) });
  const [showSkipped, setShowSkipped] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const undo = useMutation({
    mutationFn: () => api.undoDashboard(projectId),
    onSuccess: () => toast.success("Undone"),
    onError: (e) => toast.error(e.message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["dashboard", projectId] }),
  });

  const edit = useMutation<EditResult, Error, EditOp, { prev?: Dashboard }>({
    mutationFn: (op) => (op.op === "remove" ? api.deleteWidget(projectId, op.widget) : api.editDashboard(projectId, [op])),
    onMutate: async (op) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Dashboard>(key);
      if (prev) qc.setQueryData<Dashboard>(key, preview(prev, op));
      return { prev };
    },
    onSuccess: (r) => {
      toast.success(r.changes[0] ?? "Dashboard updated", { action: { label: "Undo", onClick: () => undo.mutate() } });
    },
    onError: (e, _op, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["dashboard", projectId] }),
  });

  if (isLoading) {
    return (
      <div className="dashboard-grid">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="col-span-3 rounded-xl" />)}
        {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="col-span-6 row-span-4 rounded-xl" />)}
      </div>
    );
  }
  if (error) {
    if (error instanceof ApiError && error.status === 404) return null; // no dashboard yet — page shows the upload prompt
    return <p className="text-sm text-destructive">{error.message}</p>;
  }
  if (!data) return null;

  const colors = data.theme?.colors ?? PALETTE;
  const kpiWidgets = data.widgets.filter((w) => w.type === "kpi");
  const chartWidgets = data.widgets.filter((w) => w.type !== "kpi");
  const kpis = kpiWidgets.length;
  const top = Math.min(...chartWidgets.map((w) => w.layout?.y ?? 0));
  const busy = edit.isPending || undo.isPending;

  /** Drop `dragId` on `target`: it takes the target's place (before it when coming from later, after when from earlier). */
  const dropOn = (target: Widget) => {
    const from = data.widgets.find((w) => w.id === dragId);
    setDragId(null);
    setOverId(null);
    if (!from || from.id === target.id || (from.type === "kpi") !== (target.type === "kpi")) return;
    const order = data.widgets.map((w) => w.id);
    const after = order.indexOf(from.id) < order.indexOf(target.id);
    edit.mutate({ op: "move", widget: from.id, ...(after ? { after: target.id } : { before: target.id }) });
  };

  const card = (w: Widget, layout = w.layout) => (
    <WidgetCard
      key={w.id}
      w={{ ...w, layout } as Widget}
      themeColors={colors}
      onEdit={(op) => edit.mutate(op)}
      onRemove={() => edit.mutate({ op: "remove", widget: w.id })}
      drag={{
        dragging: dragId === w.id,
        over: overId === w.id && !!dragId && (data.widgets.find((x) => x.id === dragId)?.type === "kpi") === (w.type === "kpi"),
        onDragStart: () => setDragId(w.id),
        onDragEnter: () => setOverId(w.id),
        onDrop: () => dropOn(w),
        onDragEnd: () => { setDragId(null); setOverId(null); },
      }}
    />
  );

  return (
    <ThemeColorsContext.Provider value={colors}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            {data.generated_by === "rules" ? <Wand2 className="size-3.5" /> : <Sparkles className="size-3.5 text-primary" />}
            {SOURCE[data.generated_by] ?? data.generated_by}
          </span>
          <span>·</span>
          <span>{formatDate(data.generated_at)}</span>
          <span>·</span>
          <span>{kpis} KPIs, {data.widgets.length - kpis} charts</span>
          {!!data.skipped?.length && (
            <button className="inline-flex items-center gap-0.5 hover:text-foreground" onClick={() => setShowSkipped((s) => !s)}>
              · {data.skipped.length} AI suggestion{data.skipped.length > 1 ? "s" : ""} rejected
              <ChevronDown className={`size-3.5 transition-transform ${showSkipped ? "rotate-180" : ""}`} />
            </button>
          )}
          <div className="ml-auto flex items-center gap-1">
            {busy && <Loader2 className="size-3.5 animate-spin" aria-label="Saving" />}
            {data.can_undo && (
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => undo.mutate()} disabled={busy}><Undo2 /> Undo</Button>
            )}
            {data.palettes && <ThemePicker data={data} onPick={(p) => edit.mutate({ op: "set_palette", palette: p })} />}
          </div>
        </div>
        {showSkipped && (
          <ul className="list-disc space-y-0.5 rounded-lg border bg-muted/40 py-2 pr-3 pl-7 text-xs text-muted-foreground">
            {data.skipped.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        )}
        {kpis > 0 && <div className="kpi-strip">{kpiWidgets.map((w) => card(w))}</div>}
        <div className="dashboard-grid">
          {chartWidgets.map((w) => card(w, { ...w.layout, y: w.layout.y - top }))}
        </div>
        <p className="text-center text-[11px] text-muted-foreground">
          Drag a card by its handle to move it, use its ⋯ menu for type, colour and width — or just ask in the Ask AI tab.
        </p>
      </div>
    </ThemeColorsContext.Provider>
  );
}

function ThemePicker({ data, onPick }: { data: Dashboard; onPick: (palette: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"><Palette /> Colours</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Dashboard colours</DropdownMenuLabel>
        {Object.entries(data.palettes).map(([name, cols]) => (
          <DropdownMenuItem key={name} onSelect={() => onPick(name)}>
            {data.theme.palette === name ? <Check /> : <span className="size-4" />}
            <span className="w-14 capitalize">{name}</span>
            <span className="ml-auto flex">
              {cols.slice(0, 5).map((c) => <span key={c} className="-ml-1 size-3.5 rounded-full border border-popover first:ml-0" style={{ backgroundColor: c }} />)}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
