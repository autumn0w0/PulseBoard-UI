import { useMutation } from "@tanstack/react-query";
import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, type Job } from "@/lib/api";
import { cn } from "@/lib/utils";

const ACCEPT = ".csv,.tsv,.xlsx,.xls,.json";
const MAX_MB = 50;

/** Drag & drop (or click) to upload a data file. Calls onUploaded with the dashboard job. */
export function UploadDropzone({ projectId, onUploaded, compact = false }: {
  projectId: string; onUploaded: (job: Job | null) => void; compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const upload = useMutation({
    mutationFn: (file: File) => api.upload(projectId, file),
    onSuccess: (r, file) => {
      toast.success(`${file.name}: ${r.row_count.toLocaleString()} rows × ${r.columns.length} columns`);
      onUploaded(r.job);
    },
    onError: (e) => toast.error(e.message),
  });

  const pick = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`File is larger than ${MAX_MB} MB`);
    upload.mutate(f);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !upload.isPending && input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        compact ? "p-6" : "p-12",
        drag ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40",
        upload.isPending && "pointer-events-none opacity-70",
      )}
    >
      <input ref={input} type="file" accept={ACCEPT} className="hidden" data-testid="file-input"
        onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {upload.isPending ? <Loader2 className="animate-spin" /> : <FileUp />}
      </div>
      <p className="font-medium">{upload.isPending ? "Uploading & analysing…" : "Drop a file here, or click to browse"}</p>
      <p className="text-xs text-muted-foreground">CSV, TSV, Excel or JSON · up to {MAX_MB} MB</p>
    </div>
  );
}
