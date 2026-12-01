import { useQuery } from "@tanstack/react-query";
import { FolderOpen, LayoutDashboard, MoreHorizontal, Plus, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CreateProjectDialog } from "@/components/project/CreateProjectDialog";
import { DeleteProjectButton } from "@/components/project/DeleteProjectButton";
import { StatusBadge } from "@/components/project/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type Project } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/format";

function ProjectCard({ project }: { project: Project }) {
  const ds = project.dataset;
  return (
    <Card className="group relative gap-0 p-0 transition-shadow hover:shadow-md">
      <Link to={`/projects/${project.project_id}`} className="block p-5" aria-label={`Open ${project.name}`}>
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {project.has_dashboard ? <LayoutDashboard className="size-5" /> : <Upload className="size-5" />}
          </div>
          <StatusBadge status={project.status} />
        </div>
        <h3 className="truncate font-semibold">{project.name}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground capitalize">{project.domain}</p>
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <span className="truncate">{ds ? `${ds.filename} · ${ds.row_count.toLocaleString()} rows` : "No data yet"}</span>
          <span className="shrink-0 pl-2">{timeAgo(project.last_used_at)}</span>
        </div>
      </Link>
      <div className="absolute right-3 bottom-12 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Project actions"><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DeleteProjectButton
              project={project}
              trigger={<DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}><Trash2 /> Delete</DropdownMenuItem>}
            />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </Card>
  );
}

export function ProjectsPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const { data: projects, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["projects", user!.user_id],
    queryFn: () => api.projects(user!.user_id),
  });
  const filtered = useMemo(
    () => (projects ?? []).filter((p) => `${p.name} ${p.domain} ${p.dataset?.filename ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [projects, q],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">Hi {user?.name.split(" ")[0]} — pick a project or start a new one.</p>
        </div>
        <div className="flex items-center gap-2">
          {!!projects?.length && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="w-56 pl-8" />
            </div>
          )}
          <CreateProjectDialog />
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
      ) : isError ? (
        <Card className="items-center p-10 text-center">
          <p className="text-destructive">{error.message}</p>
          <Button variant="outline" onClick={() => refetch()}>Try again</Button>
        </Card>
      ) : !projects?.length ? (
        <Card className="items-center gap-3 border-dashed p-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><FolderOpen /></div>
          <h2 className="text-lg font-semibold">No projects yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">Create a project, upload a CSV or Excel file, and PulseBoard builds the dashboard for you.</p>
          <CreateProjectDialog trigger={<Button className="mt-2"><Plus /> Create your first project</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => <ProjectCard key={p.project_id} project={p} />)}
          {!filtered.length && <p className="text-sm text-muted-foreground">No projects match “{q}”.</p>}
        </div>
      )}
    </div>
  );
}
