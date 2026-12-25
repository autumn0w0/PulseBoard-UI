import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, type DataLoad, type QualityColumn, type QualityIssue, type QualityReport } from "@/lib/api";
import { formatDate } from "@/lib/format";

const n = (v: number) => v.toLocaleString();
const rows = (v: number) => `${n(v)} ${v === 1 ? "row" : "rows"}`;

function percent(share: number): string {
  if (share > 0 && share < 0.001) return "<0.1%";
  if (share < 1 && share > 0.999) return ">99.9%";
  return `${+(share * 100).toFixed(1)}%`;
}

function fileSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  const i = bytes ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3) : 0;
  return `${+(bytes / 1024 ** i).toFixed(i > 1 ? 1 : 0)} ${units[i]}`;
}

function duration(seconds: number): string {
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
}

const TYPE_NAME: Record<string, string> = { integer: "whole numbers", float: "numbers", date: "dates", datetime: "dates" };

/** What each kind of issue means, and what to say about each column. */
const ISSUES: Record<QualityIssue["kind"], { title: string; hint: string; detail?: (c: QualityColumn) => string }> = {
  invalid: {
    title: "Values that couldn't be read",
    hint: "These don't fit the rest of their column, so they were stored as empty and are left out of totals and charts.",
    detail: (c) => `${n(c.count)} not ${TYPE_NAME[c.dtype ?? ""] ?? "readable"}`,
  },
  duplicate_rows: { title: "Duplicate rows", hint: "Rows identical to another row in every column. They're kept, so they count more than once in totals." },
  placeholder: {
    title: "Placeholders counted as real values",
    hint: "Text like “Unspecified” stands for a missing value, but charts show it as a category of its own.",
    detail: (c) => percent(c.share),
  },
  mostly_empty: { title: "Mostly empty columns", hint: "At least half of the cells are empty. Charts of these describe only part of the data.", detail: (c) => `${percent(c.share)} empty` },
  some_empty: { title: "Columns with gaps", hint: "Between 5% and 50% of the cells are empty.", detail: (c) => `${percent(c.share)} empty` },
  constant: { title: "Only one value", hint: "Every filled cell is the same, so there's nothing to compare." },
  blank_rows: { title: "Blank rows removed", hint: "Rows with nothing in them were skipped." },
};

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card className="gap-1 px-5 py-4">
      <p className={`text-2xl font-semibold tabular-nums ${warn ? "text-warning" : ""}`}>{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </Card>
  );
}

function Issue({ issue }: { issue: QualityIssue }) {
  const info = ISSUES[issue.kind];
  const warning = issue.severity === "warning";
  return (
    <li className="flex gap-3 border-t py-4 first:border-t-0 first:pt-0 last:pb-0">
      {warning ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Warning" />
        : <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Note" />}
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="font-medium">
            {info.title}
            <span className="ml-2 font-normal text-muted-foreground">
              {issue.count ? rows(issue.count) : `${issue.columns.length} ${issue.columns.length === 1 ? "column" : "columns"}`}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">{info.hint}</p>
        </div>
        {issue.columns.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-sm">
            {issue.columns.map((c) => (
              <li key={c.name} className="max-w-full rounded-md border px-2.5 py-1">
                <span className="font-medium">{c.original_name}</span>
                {info.detail && <span className="ml-1.5 text-muted-foreground tabular-nums">{info.detail(c)}</span>}
                {!!c.examples?.length && (
                  <span className="ml-1.5 break-words text-muted-foreground">
                    {issue.kind === "invalid" ? "e.g. " : ""}{c.examples.map((e) => `“${e}”`).join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Report({ report }: { report: QualityReport }) {
  const s = report.summary;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="of cells are filled in" value={s.filled_share === null ? "—" : percent(s.filled_share)} />
        <Stat label="values couldn't be read" value={n(s.invalid_values)} warn={s.invalid_values > 0} />
        <Stat label={s.duplicate_rows === null ? "duplicate rows (upload again to check)" : "duplicate rows"}
          value={s.duplicate_rows === null ? "—" : n(s.duplicate_rows)} warn={!!s.duplicate_rows} />
        <Stat label={`rows × ${s.column_count} columns`} value={n(s.row_count)} />
      </div>
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>What to know about this data</CardTitle>
          <CardDescription>Things that can affect your charts and answers.</CardDescription>
        </CardHeader>
        <CardContent>
          {report.issues.length ? (
            <ul>{report.issues.map((i) => <Issue key={i.kind} issue={i} />)}</ul>
          ) : (
            <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 text-success" /> No problems found.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}

const MODE_NAME: Record<DataLoad["mode"], string> = { replace: "All data", append: "Added rows", upsert: "Updated rows" };

function RowCount({ load }: { load: DataLoad }) {
  if (load.row_count === null) return <>—</>;
  const parts = [load.rows_added ? `+${n(load.rows_added)}` : "", load.rows_updated ? `${n(load.rows_updated)} updated` : ""].filter(Boolean);
  return (
    <>
      <div>{n(load.row_count)}</div>
      {load.mode !== "replace" && <div className="text-xs text-muted-foreground">{parts.join(", ") || "no change"}</div>}
    </>
  );
}

function Changes({ load }: { load: DataLoad }) {
  if (load.error) return <span className="text-destructive">{load.error}</span>;
  const c = load.changes;
  if (!c) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="space-y-0.5">
      {c.added.length > 0 && <p>Added: {c.added.join(", ")}</p>}
      {c.removed.length > 0 && <p>Removed: {c.removed.join(", ")}</p>}
      {c.retyped.length > 0 && <p>Type changed: {c.retyped.join(", ")}</p>}
    </div>
  );
}

function History({ loads }: { loads: DataLoad[] }) {
  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>Load history</CardTitle>
        <CardDescription>Every file uploaded to this project, the rows it led to, and how the columns changed.</CardDescription>
      </CardHeader>
      <CardContent>
        {loads.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing recorded yet. Uploads from now on will appear here.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Uploaded</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Rows</TableHead>
                <TableHead className="text-right">Columns</TableHead>
                <TableHead className="text-right">Load time</TableHead>
                <TableHead>Column changes / error</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loads.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-muted-foreground">{formatDate(l.started_at)}</TableCell>
                  <TableCell className="max-w-[280px]">
                    <div className="truncate font-medium" title={l.filename}>{l.filename}</div>
                    <div className="text-xs text-muted-foreground">{fileSize(l.file_size)} · {MODE_NAME[l.mode]}</div>
                  </TableCell>
                  <TableCell>
                    {l.status === "failed" ? <Badge variant="destructive">Failed</Badge>
                      : l.status === "running" ? <Badge variant="warning">Loading</Badge>
                      : l.current ? <Badge variant="success">In use</Badge>
                      : <Badge variant="secondary">Replaced</Badge>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums"><RowCount load={l} /></TableCell>
                  <TableCell className="text-right tabular-nums">{l.column_count ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.seconds === null ? "—" : duration(l.seconds)}</TableCell>
                  <TableCell className="min-w-[220px] text-xs whitespace-normal"><Changes load={l} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function QualityView({ projectId }: { projectId: string }) {
  const { data, isLoading, error } = useQuery({ queryKey: ["quality", projectId], queryFn: () => api.quality(projectId) });
  if (isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (error) return <p className="text-sm text-muted-foreground">{error.message}</p>;
  if (!data) return null;
  return (
    <div className="space-y-6">
      {data.report && <Report report={data.report} />}
      <History loads={data.loads} />
    </div>
  );
}
