/**
 * Plotly wrapper. This module is lazy-loaded (React.lazy) so the ~5 MB plotly
 * bundle is only downloaded when a dashboard with charts is opened.
 */
import Plotly from "plotly.js-dist-min";
import createPlotlyComponent from "react-plotly.js/factory";

const Plot = createPlotlyComponent(Plotly);

export interface PlotlyChartProps {
  data: Record<string, unknown>[];
  layout: Record<string, unknown>;
}

// World map topology is bundled in /public/topojson — no CDN needed for maps
const CONFIG = {
  displaylogo: false,
  responsive: true,
  modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
  topojsonURL: `${import.meta.env.BASE_URL}topojson/`,
};

export default function PlotlyChart({ data, layout }: PlotlyChartProps) {
  // A real font name, not "inherit": Plotly measures labels outside the chart, where "inherit" is a
  // different font, so it reserved too little room and long labels were cut off.
  const family = getComputedStyle(document.body).fontFamily;
  return (
    <Plot
      data={data}
      layout={{ autosize: true, ...layout, font: { ...(layout.font as object), family } }}
      config={CONFIG}
      useResizeHandler
      style={{ width: "100%", height: "100%" }}
    />
  );
}
