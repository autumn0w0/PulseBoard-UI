/**
 * Turn a chart widget (type + encoding + {columns, rows}) into a Plotly figure.
 * Pure function — no React — so it's easy to test and reuse.
 */
import type { Cell, ChartWidget } from "@/lib/api";
import { formatValue, stripUnit } from "@/lib/format";

/** Main bar/line colour — one hue across the board keeps the dashboard calm (like BI tools). */
export const PRIMARY = "#6366f1";
export const PALETTE = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6", "#f97316", "#64748b", "#ec4899"];

type Trace = Record<string, unknown>;
export interface Figure { data: Trace[]; layout: Record<string, unknown>; note?: string }

function column(w: ChartWidget) {
  const idx = Object.fromEntries((w.data?.columns ?? []).map((c, i) => [c, i]));
  return (name: string): Cell[] => (w.data?.rows ?? []).map((r) => r[idx[name]]);
}

/** Rows like (x, series, value) → one trace per series. */
function bySeries(w: ChartWidget, xKey: string) {
  const col = column(w);
  const xs = col(xKey), ss = col("series"), vs = col("value");
  const groups = new Map<string, { x: Cell[]; y: Cell[] }>();
  xs.forEach((x, i) => {
    const key = String(ss[i]);
    if (!groups.has(key)) groups.set(key, { x: [], y: [] });
    groups.get(key)!.x.push(x);
    groups.get(key)!.y.push(vs[i]);
  });
  return [...groups.entries()].map(([name, g]) => ({ name, ...g }));
}

/**
 * Numbers stored "in millions" (Box Office (M)) → real units, so axes and labels read
 * 12.3B instead of 12.3k. Also drops the "(M)" from labels since it no longer applies.
 */
export function applyScale(w: ChartWidget): ChartWidget {
  const enc = w.encoding ?? {};
  const ys = enc.format === "percent" ? 1 : enc.scale ?? 1;
  const xs = enc.x_scale ?? 1;
  if ((ys === 1 && xs === 1) || !w.data) return w;
  const yCols = new Set(["value", ...(w.type === "scatter" ? ["y"] : [])]);
  const xCols = new Set(w.type === "scatter" ? ["x"] : w.type === "histogram" ? ["bin_start", "bin_end"] : []);
  if (w.type === "histogram") yCols.clear(); // histogram value = row count
  const factor = w.data.columns.map((c) => (yCols.has(c) ? ys : xCols.has(c) ? xs : 1));
  return {
    ...w,
    data: { ...w.data, rows: w.data.rows.map((r) => r.map((v, i) => (typeof v === "number" && factor[i] !== 1 ? v * factor[i] : v))) },
    encoding: {
      ...enc,
      x_label: xs !== 1 || w.type !== "scatter" ? stripUnit(enc.x_label) : enc.x_label,
      y_label: stripUnit(enc.y_label),
      value_label: stripUnit(enc.value_label),
      column_labels: enc.column_labels?.map((l) => stripUnit(l) ?? l),
    },
  };
}

/** Blend two #rrggbb colours (t = 0 → a, 1 → b). */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/**
 * @param colors dashboard theme palette (first = main colour); a widget's own style.color wins.
 */
export function buildFigure(w: ChartWidget, dark: boolean, colors: string[] = PALETTE): Figure {
  const enc = w.encoding ?? {};
  const own = w.style?.color;
  const pal = own ? [own, ...colors.filter((c) => c !== own)] : colors.length ? colors : PALETTE;
  const main = pal[0];
  const base = dark ? "#0f172a" : "#ffffff";
  const col = column(w);
  const text = dark ? "#cbd5e1" : "#374151";
  const grid = dark ? "rgba(255,255,255,0.08)" : "#eef0f4";
  const tickformat = enc.format === "percent" ? ".0%" : "";
  const hoverFmt = enc.format === "percent" ? ":.1%" : ":,.2~f";

  let layout: Record<string, unknown> = {
    margin: { l: 40, r: 8, t: 4, b: 28 },
    font: { size: 10, color: text, family: "inherit" },
    colorway: pal,
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    showlegend: false,
    hovermode: "closest",
    hoverlabel: { bgcolor: dark ? "#1e293b" : "#ffffff", bordercolor: grid, font: { color: text } },
    xaxis: { automargin: true, gridcolor: grid, zerolinecolor: grid, showgrid: false, exponentformat: "B" },
    yaxis: { automargin: true, gridcolor: grid, zerolinecolor: grid, tickformat, exponentformat: "B" },
    legend: { orientation: "h", y: -0.22, x: 0 },
    modebar: { bgcolor: "rgba(0,0,0,0)", color: dark ? "#64748b" : "#9ca3af", activecolor: main },
  };
  let data: Trace[] = [];
  let note: string | undefined;

  switch (w.type) {
    case "bar":
    case "horizontal_bar": {
      const horiz = w.type === "horizontal_bar";
      const groups = enc.series ? bySeries(w, "label") : [{ name: "", x: col("label"), y: col("value") }];
      const labelled = !enc.series && groups[0].x.length <= 20; // value on every bar, axis hidden
      const label = (v: Cell) => formatValue(v, enc.format === "percent" ? "percent" : "number");
      const single = enc.series ? {} : { marker: { color: main } };
      data = groups.map((g) =>
        horiz
          ? { type: "bar", orientation: "h", name: g.name, y: g.x.map(String).reverse(), x: [...g.y].reverse(), ...single,
              text: labelled ? [...g.y].reverse().map(label) : undefined, texttemplate: labelled ? "%{text}" : undefined,
              textposition: "outside", cliponaxis: false,
              hovertemplate: `%{y}: %{x${hoverFmt}}<extra>${g.name}</extra>` }
          : { type: "bar", name: g.name, x: enc.x_type === "time" ? g.x : g.x.map(String), y: g.y, ...single,
              text: labelled ? g.y.map(label) : undefined, texttemplate: labelled ? "%{text}" : undefined,
              textposition: "outside", cliponaxis: false,
              hovertemplate: `%{x}: %{y${hoverFmt}}<extra>${g.name}</extra>` },
      );
      if (horiz) {
        layout = { ...layout, margin: { l: 8, r: 36, t: 4, b: labelled ? 4 : 24 },
          xaxis: { ...(layout.yaxis as object), visible: !labelled },
          yaxis: { automargin: true, gridcolor: "rgba(0,0,0,0)", ticksuffix: "  " } };
      } else if (labelled) {
        layout = { ...layout, margin: { l: 8, r: 8, t: 16, b: 28 }, yaxis: { visible: false } };
      }
      const xs = groups[0]?.x.map(String) ?? [];
      if (!horiz && xs.length > 12 && xs.every((x) => /^\d{1,2}:00$/.test(x))) { // hours: every third label is enough
        layout.xaxis = { ...(layout.xaxis as object), type: "category", tickangle: 0, tickvals: xs.filter((_, i) => i % 3 === 0) };
      }
      layout.bargap = 0.3;
      layout.barmode = "group";
      layout.showlegend = !!enc.series;
      break;
    }

    case "line":
    case "area": {
      const groups = enc.series ? bySeries(w, "period") : [{ name: "", x: col("period"), y: col("value") }];
      const stacked = w.type === "area" && !!enc.series;
      data = groups.map((g) => ({
        type: "scatter",
        mode: g.x.length > 40 ? "lines" : "lines+markers",
        name: g.name, x: g.x, y: g.y,
        line: { width: 2, shape: "spline", smoothing: 0.3, ...(enc.series ? {} : { color: main }) },
        marker: { size: 5 },
        fill: w.type === "area" ? (stacked ? "tonexty" : "tozeroy") : undefined,
        stackgroup: stacked ? "one" : undefined,
        hovertemplate: `%{x}: %{y${hoverFmt}}<extra>${g.name}</extra>`,
      }));
      if (enc.time_grain === "year") (layout.xaxis as Record<string, unknown>).tickformat = "d"; // integer years
      layout.showlegend = !!enc.series;
      layout.hovermode = "x unified";
      break;
    }

    case "pie":
      data = [{
        type: "pie", labels: col("label").map(String), values: col("value"), hole: 0.55, sort: false,
        textinfo: "percent", textposition: "inside", marker: { colors: pal, line: { color: dark ? "#0f172a" : "#fff", width: 2 } },
        hovertemplate: `%{label}: %{value${hoverFmt}} (%{percent})<extra></extra>`,
      }];
      layout = { ...layout, showlegend: true, legend: { orientation: "v", x: 1.02, y: 0.5 }, margin: { l: 4, r: 4, t: 4, b: 4 } }; // keeps modebar
      break;

    case "scatter":
      data = [{
        type: "scattergl", mode: "markers", x: col("x"), y: col("y"),
        text: enc.label ? col("label") : undefined,
        marker: { size: 6, opacity: 0.55, color: main },
        hovertemplate: `${enc.label ? "%{text}<br>" : ""}${enc.x_label}: %{x:,}<br>${enc.y_label}: %{y:,}<extra></extra>`,
      }];
      // scatter is the one chart where axis names are needed to read it
      (layout.xaxis as Record<string, unknown>).title = { text: enc.x_label ?? "", standoff: 4 };
      (layout.yaxis as Record<string, unknown>).title = { text: enc.y_label ?? "", standoff: 4 };
      break;

    case "histogram": {
      const starts = col("bin_start") as number[], ends = col("bin_end") as number[];
      const span = Math.abs((ends.at(-1) ?? 0) - (starts[0] ?? 0));
      const dp = span >= 100 ? 0 : span >= 10 ? 1 : 2;
      const bin = (v: number) => formatValue(enc.format === "percent" ? v : Number(v.toFixed(dp)), enc.format === "percent" ? "percent" : "number");
      data = [{ type: "bar", x: starts.map((s, i) => `${bin(s)}–${bin(ends[i])}`), y: col("value"),
        marker: { color: main, opacity: 0.85 }, hovertemplate: "%{x}: %{y:,} rows<extra></extra>" }];
      layout.bargap = 0.06;
      (layout.xaxis as Record<string, unknown>).tickangle = -35;
      (layout.yaxis as Record<string, unknown>).tickformat = "~s";
      break;
    }

    case "heatmap": {
      const xs = col("x").map(String), ys = col("y").map(String), vs = col("value");
      const ux = [...new Set(xs)], uy = [...new Set(ys)];
      const z: (Cell)[][] = uy.map(() => ux.map(() => null));
      xs.forEach((x, i) => { z[uy.indexOf(ys[i])][ux.indexOf(x)] = vs[i]; });
      data = [{ type: "heatmap", x: ux, y: uy, z, colorscale: [[0, mix(main, base, 0.88)], [1, main]], hoverongaps: false,
        colorbar: { thickness: 10, outlinewidth: 0, tickformat, exponentformat: "B" }, hovertemplate: `%{y} × %{x}: %{z${hoverFmt}}<extra></extra>` }];
      (layout.yaxis as Record<string, unknown>).tickformat = "";
      break;
    }

    case "map": {
      const geo = {
        showframe: false, showcoastlines: false, projection: { type: "natural earth" }, bgcolor: "rgba(0,0,0,0)",
        showcountries: true, countrycolor: dark ? "#334155" : "#d1d5db", showland: true, landcolor: dark ? "#1e293b" : "#f3f4f6",
        lakecolor: "rgba(0,0,0,0)", showocean: false,
      };
      if (enc.map_type === "points") {
        data = [{ type: "scattergeo", lat: col("lat"), lon: col("lon"), mode: "markers",
          marker: { size: 6, opacity: 0.75, color: enc.value ? col("value") : main, colorscale: [[0, mix(main, base, 0.75)], [1, main]] } }];
        layout = { ...layout, geo, margin: { l: 0, r: 0, t: 0, b: 0 } };
      } else if (enc.location_type === "country") {
        data = [{ type: "choropleth", locationmode: "country names", locations: col("location"), z: col("value"),
          colorscale: [[0, mix(main, base, 0.75)], [1, dark ? mix(main, "#ffffff", 0.25) : mix(main, "#000000", 0.2)]], marker: { line: { color: dark ? "#0f172a" : "#fff", width: 0.5 } },
          colorbar: { thickness: 10, len: 0.6, outlinewidth: 0, tickformat, exponentformat: "B" },
          hovertemplate: `%{location}: %{z${hoverFmt}}<extra></extra>` }];
        layout = { ...layout, geo, margin: { l: 0, r: 0, t: 0, b: 0 } };
      } else {
        // states / cities can't be placed without coordinates → ranked bars
        const locs = col("location").slice(0, 15), vals = col("value").slice(0, 15);
        data = [{ type: "bar", orientation: "h", y: locs.map(String).reverse(), x: [...vals].reverse(),
          marker: { color: main }, hovertemplate: `%{y}: %{x${hoverFmt}}<extra></extra>` }];
        layout = { ...layout, margin: { l: 8, r: 12, t: 6, b: 36 }, yaxis: { automargin: true, ticksuffix: "  " },
          xaxis: { gridcolor: grid, tickformat } };
        note = `Shown as bars — ${enc.location_type} names need coordinates for a map`;
      }
      break;
    }
  }
  return { data, layout, note };
}
