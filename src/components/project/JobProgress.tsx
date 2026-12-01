import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { Job } from "@/lib/api";

export function JobProgress({ job }: { job: Job | undefined }) {
  const status = job?.status ?? "queued";
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
      <div className="text-primary">
        {status === "done" ? <CheckCircle2 className="text-success" /> : status === "failed" ? <XCircle className="text-destructive" /> : <Loader2 className="animate-spin" />}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex justify-between gap-4 text-sm">
          <span className="truncate font-medium">{status === "failed" ? "Dashboard build failed" : job?.step || "Starting…"}</span>
          <span className="text-muted-foreground tabular-nums">{job?.progress ?? 0}%</span>
        </div>
        <Progress value={job?.progress ?? 0} />
        {job?.error && <p className="text-xs text-destructive">{job.error}</p>}
      </div>
    </div>
  );
}
