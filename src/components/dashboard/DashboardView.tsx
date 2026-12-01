import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Sparkles, Wand2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError, type Dashboard } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { WidgetCard } from "./WidgetCard";

const SOURCE: Record<Dashboard["generated_by"], string> = {
  llm: "Designed by AI",
  "llm+rules": "Designed by AI (+ rules)",
  rules: "Built with rules (AI unavailable)",
};

export function DashboardView({ projectId, debug }: { projectId: string; debug: boolean }) {
  const qc = useQueryClient();
  const key = ["dashboard", projectId, debug];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => api.dashboard(projectId, debug) });
  const [showSkipped, setShowSkipped] = useState(false);

  const remove = useMutation({
    mutationFn: (widgetId: string) => api.deleteWidget(projectId, widgetId),
    onMutate: async (widgetId) => {
      // remove instantly, then refetch for the re-flowed layout
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Dashboard>(key);
      if (prev) qc.setQueryData<Dashboard>(key, { ...prev, widgets: prev.widgets.filter((w) => w.id !== widgetId) });
      return { prev };
    },
    onError: (e, _id, ctx) => {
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

  const kpiWidgets = data.widgets.filter((w) => w.type === "kpi");
  const chartWidgets = data.widgets.filter((w) => w.type !== "kpi");
  const kpis = kpiWidgets.length;
  const top = Math.min(...chartWidgets.map((w) => w.layout?.y ?? 0));
  return (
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
      </div>
      {showSkipped && (
        <ul className="list-disc space-y-0.5 rounded-lg border bg-muted/40 py-2 pr-3 pl-7 text-xs text-muted-foreground">
          {data.skipped.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      )}
      {kpis > 0 && (
        <div className="kpi-strip">
          {kpiWidgets.map((w) => <WidgetCard key={w.id} w={w} onRemove={() => remove.mutate(w.id)} />)}
        </div>
      )}
      <div className="dashboard-grid">
        {chartWidgets.map((w) => (
          <WidgetCard key={w.id} w={{ ...w, layout: { ...w.layout, y: w.layout.y - top } }} onRemove={() => remove.mutate(w.id)} />
        ))}
      </div>
    </div>
  );
}
