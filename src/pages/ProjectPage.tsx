import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Bot, CloudUpload, Database, Download, LayoutDashboard, Loader2, MoreHorizontal, RefreshCw, ShieldCheck, Trash2, Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ChatView } from "@/components/chat/ChatView";
import { BigQueryDialog } from "@/components/project/BigQueryDialog";
import { ChangeDataDialog } from "@/components/project/ChangeDataDialog";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { DataView } from "@/components/project/DataView";
import { DeleteProjectButton } from "@/components/project/DeleteProjectButton";
import { JobProgress } from "@/components/project/JobProgress";
import { QualityView } from "@/components/project/QualityView";
import { StatusBadge } from "@/components/project/StatusBadge";
import { UploadDropzone } from "@/components/project/UploadDropzone";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJob } from "@/hooks/useJob";
import { api, ApiError, type Job } from "@/lib/api";

const DONE: Record<string, string> = { update: "Data updated", bigquery: "Copied to BigQuery" };

export function ProjectPage() {
  const { projectId = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [jobId, setJobId] = useState<string | null>(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [bigQueryOpen, setBigQueryOpen] = useState(false);
  const [debug, setDebug] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const handled = useRef<string | null>(null); // last job whose result was shown

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.project(projectId),
    // a build started elsewhere (other tab / before reload): watch the status until it settles
    refetchInterval: (q) => (q.state.data?.status === "processing" && !jobId ? 2000 : false),
  });

  const { data: job } = useJob(jobId);

  // Pick up a job that was already running, e.g. after a page reload
  const activeJobId = project?.active_job?.job_id;
  useEffect(() => {
    if (activeJobId && handled.current !== activeJobId) setJobId((id) => id ?? activeJobId);
  }, [activeJobId]);

  // When the job finishes: refresh everything and hide the progress bar
  useEffect(() => {
    if (!job || handled.current === job.job_id || (job.status !== "done" && job.status !== "failed")) return;
    handled.current = job.job_id;
    if (job.status === "done") toast.success(DONE[job.kind] ?? "Dashboard ready");
    else toast.error(job.step ?? "Failed", { description: job.error ?? "Unknown error", duration: 10_000 });
    qc.invalidateQueries({ queryKey: ["project", projectId] });
    qc.invalidateQueries({ queryKey: ["dashboard", projectId] });
    qc.invalidateQueries({ queryKey: ["dataset", projectId] });
    qc.invalidateQueries({ queryKey: ["quality", projectId] });
    qc.invalidateQueries({ queryKey: ["bigquery", projectId] });
    qc.invalidateQueries({ queryKey: ["chat", projectId] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    const t = setTimeout(() => setJobId(null), 1200);
    return () => clearTimeout(t);
  }, [job, projectId, qc]);

  // when the status flips away from "processing" without a job we were tracking
  const lastStatus = useRef(project?.status);
  useEffect(() => {
    if (lastStatus.current === "processing" && project?.status !== "processing") {
      qc.invalidateQueries({ queryKey: ["dashboard", projectId] });
    }
    lastStatus.current = project?.status;
  }, [project?.status, projectId, qc]);

  const onUploaded = (j: Job) => {
    setChangeOpen(false);
    setJobId(j.job_id); // the current data stays on screen until the new file has loaded
    qc.invalidateQueries({ queryKey: ["projects"] });
  };

  const regenerate = useMutation({
    mutationFn: () => api.regenerate(projectId),
    onSuccess: (j) => setJobId(j.job_id),
    onError: (e) => toast.error(e.message),
  });

  const exportXlsx = useMutation({
    mutationFn: () => api.exportDashboard(projectId),
    onSuccess: ({ blob, name }) => {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
      a.click();
      URL.revokeObjectURL(a.href);
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <Skeleton className="h-[60vh] rounded-xl" />;
  if (error || !project) {
    return (
      <Card className="items-center gap-3 p-12 text-center">
        <p className="font-medium">{error instanceof ApiError && error.status === 404 ? "Project not found" : error?.message}</p>
        <Button asChild variant="outline"><Link to="/"><ArrowLeft /> Back to projects</Link></Button>
      </Card>
    );
  }

  const building = !!jobId || project.status === "processing";
  const ds = project.dataset;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Projects
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{project.name}</h1>
            <StatusBadge status={building && job?.kind !== "bigquery" ? "processing" : project.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="capitalize">{project.domain}</span>
            {ds && <> · {ds.filename} · {ds.row_count.toLocaleString()} rows × {ds.column_count} columns</>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.has_dashboard && tab === "dashboard" && (
            <div className="mr-1 flex items-center gap-2">
              <Switch id="debug" checked={debug} onCheckedChange={setDebug} />
              <Label htmlFor="debug" className="text-xs text-muted-foreground">Show SQL</Label>
            </div>
          )}
          {ds && (
            <Button variant="outline" onClick={() => regenerate.mutate()} disabled={building || regenerate.isPending}>
              <RefreshCw className={building ? "animate-spin" : ""} /> Regenerate
            </Button>
          )}
          {project.has_dashboard && (
            <Button onClick={() => exportXlsx.mutate()} disabled={exportXlsx.isPending || building}>
              {exportXlsx.isPending ? <Loader2 className="animate-spin" /> : <Download />} Export Excel
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ds && <DropdownMenuItem onSelect={() => setChangeOpen(true)} disabled={building}><Upload /> Add or replace data</DropdownMenuItem>}
              {ds && <DropdownMenuItem onSelect={() => setBigQueryOpen(true)}><CloudUpload /> Send to BigQuery</DropdownMenuItem>}
              {ds && <DropdownMenuSeparator />}
              <DeleteProjectButton
                project={project}
                onDeleted={() => navigate("/")}
                trigger={<DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}><Trash2 /> Delete project</DropdownMenuItem>}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {building && <JobProgress job={job ?? (project.status === "processing" ? { job_id: "", project_id: projectId, kind: "dashboard", status: "running", progress: 50, step: "Building dashboard…", error: null } : undefined)} />}

      {/* No data yet */}
      {!ds ? !building && (
        <div className="mx-auto max-w-2xl space-y-3 py-6">
          <div className="text-center">
            <h2 className="text-lg font-semibold">Upload your data</h2>
            <p className="text-sm text-muted-foreground">We'll detect every column, then build KPIs and charts automatically.</p>
          </div>
          <UploadDropzone projectId={projectId} onUploaded={onUploaded} />
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="dashboard"><LayoutDashboard /> Dashboard</TabsTrigger>
            <TabsTrigger value="data"><Database /> Data</TabsTrigger>
            <TabsTrigger value="quality"><ShieldCheck /> Quality</TabsTrigger>
            <TabsTrigger value="ask"><Bot /> Ask AI</TabsTrigger>
          </TabsList>
          <TabsContent value="dashboard">
            {project.has_dashboard ? (
              <DashboardView projectId={projectId} debug={debug} />
            ) : !building && (
              <Card className="items-center gap-3 border-dashed p-12 text-center">
                <LayoutDashboard className="size-8 text-muted-foreground" />
                <p className="font-medium">{project.status === "failed" ? "The last build failed." : "No dashboard yet."}</p>
                <Button onClick={() => regenerate.mutate()} disabled={regenerate.isPending}><RefreshCw /> Build dashboard</Button>
              </Card>
            )}
          </TabsContent>
          <TabsContent value="data">
            <DataView projectId={projectId} />
          </TabsContent>
          <TabsContent value="quality">
            <QualityView projectId={projectId} />
          </TabsContent>
          <TabsContent value="ask">
            <ChatView projectId={projectId} filename={ds.filename} onOpenDashboard={() => setTab("dashboard")} />
          </TabsContent>
        </Tabs>
      )}

      {ds && <BigQueryDialog projectId={projectId} open={bigQueryOpen} onOpenChange={setBigQueryOpen} busy={building}
        onStarted={(j) => { setBigQueryOpen(false); setJobId(j.job_id); }} />}
      {ds && <ChangeDataDialog projectId={projectId} open={changeOpen} onOpenChange={setChangeOpen} onUploaded={onUploaded} />}
    </div>
  );
}
