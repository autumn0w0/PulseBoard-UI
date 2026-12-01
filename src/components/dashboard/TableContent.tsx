import type { ChartWidget } from "@/lib/api";
import { formatValue } from "@/lib/format";
import { applyScale } from "./figures";

export function TableContent({ w: raw }: { w: ChartWidget }) {
  const w = applyScale(raw);
  const scaled = (raw.encoding?.scale ?? 1) > 1;
  const { columns, rows } = w.data!;
  const labels = w.encoding.column_labels ?? columns;
  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b">
            <th className="w-8 py-1.5 pr-2 text-left font-medium text-muted-foreground">#</th>
            {labels.map((c, i) => (
              <th key={i} className={`py-1.5 pr-3 font-medium text-muted-foreground ${i === 0 ? "text-left" : "text-right"}`}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b last:border-0 hover:bg-muted/40">
              <td className="py-1 pr-2 text-muted-foreground tabular-nums">{ri + 1}</td>
              {r.map((v, ci) => (
                <td key={ci} className={`py-1 pr-3 ${ci === 0 ? "max-w-[280px] truncate text-left font-medium" : "text-right tabular-nums"}`}>
                  {typeof v === "number" ? formatValue(v, columns[ci] === "value" ? w.encoding.format : "number", scaled && columns[ci] === "value") : String(v ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
