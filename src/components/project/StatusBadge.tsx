import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ProjectStatus } from "@/lib/api";

const LABELS: Record<ProjectStatus, string> = {
  empty: "No data", uploaded: "Uploaded", processing: "Building", ready: "Ready", failed: "Failed",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const variant = status === "ready" ? "success" : status === "failed" ? "destructive" : status === "processing" ? "warning" : "secondary";
  return (
    <Badge variant={variant}>
      {status === "processing" && <Loader2 className="animate-spin" />}
      {LABELS[status] ?? status}
    </Badge>
  );
}
