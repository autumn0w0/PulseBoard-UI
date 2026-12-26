import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { api, type Project } from "@/lib/api";

export function DeleteProjectButton({ project, trigger, onDeleted }: {
  project: Project; trigger: React.ReactNode; onDeleted?: () => void;
}) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => api.deleteProject(project.project_id),
    onSuccess: () => {
      toast.success(`Deleted “${project.name}”`);
      // drop it from every cached project list right away, then refetch in the background
      qc.setQueriesData<Project[]>({ queryKey: ["projects"] }, (old) => old?.filter((p) => p.project_id !== project.project_id));
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.removeQueries({ queryKey: ["project", project.project_id] });
      onDeleted?.();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{project.name}”?</AlertDialogTitle>
          <AlertDialogDescription>This permanently deletes the project, its uploaded data and its dashboard. If you sent it to BigQuery, that copy stays in your Google Cloud project.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => del.mutate()}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
