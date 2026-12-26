import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type BigQueryCopy, type BigQueryInfo, type Job } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Setup() {
  return (
    <div className="space-y-3 text-sm">
      <p>BigQuery isn't set up yet. In the PulseBoard-AI-Agent folder:</p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>Add your Google Cloud project ID to <code>.env</code>: <code className="break-all">BIGQUERY_PROJECT=your-project-id</code></li>
        <li>Sign in once: <code className="break-all">gcloud auth application-default login</code></li>
        <li>Restart the API.</li>
      </ol>
    </div>
  );
}

function LastCopy({ copy }: { copy: BigQueryCopy }) {
  const ok = copy.differences.length === 0;
  return (
    <div className={`space-y-1.5 rounded-lg border p-3 text-sm ${ok ? "" : "border-destructive/50"}`}>
      <p className="flex items-center gap-2 font-medium">
        {ok ? <CheckCircle2 className="size-4 text-success" /> : <AlertTriangle className="size-4 text-destructive" />}
        {ok ? `Last copy matches: ${copy.checks} checks, every column` : `Last copy has ${copy.differences.length} differences in ${copy.checks} checks`}
      </p>
      <p className="text-muted-foreground">
        {copy.row_count.toLocaleString()} rows, {formatBytes(copy.size_bytes)}, copied {formatDate(copy.copied_at)}
      </p>
      {!copy.up_to_date && <p className="text-warning">The data here has changed since. Send it again to update the copy.</p>}
      {!ok && (
        <ul className="max-h-32 space-y-1 overflow-auto text-xs">
          {copy.differences.map((d) => <li key={d.check}>{d.check}: {d.postgres} here, {d.bigquery} in BigQuery</li>)}
        </ul>
      )}
    </div>
  );
}

function Plan({ info }: { info: BigQueryInfo }) {
  return (
    <dl className="divide-y text-sm">
      <Row label="Table"><code className="break-all">{info.table_id}</code></Row>
      <Row label="Size">About {formatBytes(info.estimated_bytes)}. The free sandbox has 10 GiB in total, and every copy uses some of it.</Row>
      <Row label="Partitions">{info.partition_by ? <>By month of <b>{info.partition_by}</b>. Filter on <code>{info.month_column}</code> to scan less.</> : "None: there's no date column"}</Row>
      <Row label="Clustering">{info.cluster_by.length ? <>By <b>{info.cluster_by.join(", ")}</b></> : "None: no suitable columns"}</Row>
    </dl>
  );
}

/** Copy a project's data to Google BigQuery, and show whether the last copy matches. */
export function BigQueryDialog({ projectId, open, onOpenChange, onStarted, busy }: {
  projectId: string; open: boolean; onOpenChange: (open: boolean) => void; onStarted: (job: Job) => void; busy: boolean;
}) {
  const { data: info, error } = useQuery({ queryKey: ["bigquery", projectId], queryFn: () => api.bigquery(projectId), enabled: open });
  const send = useMutation({
    mutationFn: () => api.copyToBigQuery(projectId),
    onSuccess: onStarted,
    onError: (e) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send to BigQuery</DialogTitle>
          <DialogDescription>Copies this project's data to your Google Cloud project, then checks every column. Nothing here changes.</DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-destructive">{error.message}</p>
          : !info ? <Skeleton className="h-40" />
          : !info.enabled ? <Setup />
          : <div className="space-y-4">{info.copy && <LastCopy copy={info.copy} />}<Plan info={info} /></div>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {info?.enabled && (
            <Button onClick={() => send.mutate()} disabled={busy || send.isPending}>
              {(busy || send.isPending) && <Loader2 className="animate-spin" />} {info.copy ? "Replace the copy" : "Send to BigQuery"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
