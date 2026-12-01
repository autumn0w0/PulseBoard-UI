import { useQuery } from "@tanstack/react-query";
import { Calendar, Hash, MapPin, Tag, Text, Type, KeyRound, ToggleLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type ColumnProfile } from "@/lib/api";
import { formatDate, formatValue } from "@/lib/format";

const MEANING: Record<ColumnProfile["semantic"], { label: string; icon: React.ElementType; hint: string }> = {
  measure: { label: "Measure", icon: Hash, hint: "Number to add up or average" },
  category: { label: "Category", icon: Tag, hint: "A few repeating values" },
  label: { label: "Name", icon: Type, hint: "Named things — titles, customers, products" },
  time: { label: "Time", icon: Calendar, hint: "Date or year" },
  geo: { label: "Location", icon: MapPin, hint: "Place" },
  id: { label: "ID", icon: KeyRound, hint: "Identifier — not charted" },
  free_text: { label: "Text", icon: Text, hint: "Long free text" },
};

function Summary({ c }: { c: ColumnProfile }) {
  if (c.min !== undefined && c.min !== null) {
    const fmt = c.unit_hint === "percent" ? "percent" : "number";
    return <>{formatValue(c.min, fmt, false)} → {formatValue(c.max, fmt, false)}</>;
  }
  if (c.top_values?.length) return <>{c.top_values.slice(0, 4).map((t) => `${t.value} (${t.count})`).join(", ")}</>;
  return <>{(c.sample_values ?? []).slice(0, 3).map(String).join(", ")}</>;
}

export function DataView({ projectId }: { projectId: string }) {
  const { data, isLoading, error } = useQuery({ queryKey: ["dataset", projectId], queryFn: () => api.dataset(projectId, 50) });

  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (error) return <p className="text-sm text-muted-foreground">{error.message}</p>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Columns</CardTitle>
          <CardDescription>
            How PulseBoard understood <span className="font-medium text-foreground">{data.filename}</span> — {data.row_count.toLocaleString()} rows, uploaded {formatDate(data.uploaded_at)}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Column</TableHead>
                <TableHead>Meaning</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Distinct</TableHead>
                <TableHead className="text-right">Empty</TableHead>
                <TableHead>Range / top values</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.columns.map((c) => {
                const m = MEANING[c.semantic] ?? MEANING.free_text;
                const Icon = c.dtype === "boolean" ? ToggleLeft : m.icon;
                return (
                  <TableRow key={c.name}>
                    <TableCell>
                      <div className="font-medium">{c.original_name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{c.name}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5" title={m.hint}>
                        <Icon className="size-4 text-muted-foreground" />
                        {m.label}
                        {c.geo_type && <span className="text-xs text-muted-foreground">({c.geo_type.replace("_", " ")})</span>}
                        {c.unit_hint && <Badge variant="secondary">{c.unit_hint}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{c.dtype}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.distinct_count.toLocaleString()}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.null_count ? c.null_count.toLocaleString() : "—"}</TableCell>
                    <TableCell className="max-w-[360px] truncate text-xs text-muted-foreground"><Summary c={c} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="gap-4">
        <CardHeader>
          <CardTitle>Preview</CardTitle>
          <CardDescription>First {data.preview.rows.length} rows as stored.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-[480px] overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr>{data.preview.columns.map((c) => <th key={c} className="px-3 py-2 text-left font-medium whitespace-nowrap">{c}</th>)}</tr>
              </thead>
              <tbody>
                {data.preview.rows.map((r, i) => (
                  <tr key={i} className="border-t hover:bg-muted/40">
                    {r.map((v, j) => (
                      <td key={j} className={`px-3 py-1.5 whitespace-nowrap ${typeof v === "number" ? "text-right tabular-nums" : ""}`}>
                        {v === null ? <span className="text-muted-foreground">—</span> : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
