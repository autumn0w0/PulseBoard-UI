import { lazy, Suspense, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { ChartWidget } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { applyScale, buildFigure } from "./figures";

const PlotlyChart = lazy(() => import("./PlotlyChart"));

export function ChartContent({ w }: { w: ChartWidget }) {
  const { theme } = useTheme();
  const fig = useMemo(() => buildFigure(applyScale(w), theme === "dark"), [w, theme]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {fig.note && <p className="mb-1 text-[11px] text-muted-foreground">{fig.note}</p>}
      <div className="min-h-0 flex-1">
        <Suspense fallback={<Skeleton className="h-full w-full" />}>
          <PlotlyChart data={fig.data} layout={fig.layout} />
        </Suspense>
      </div>
    </div>
  );
}
