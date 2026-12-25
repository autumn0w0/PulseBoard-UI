import { useMutation, useQuery } from "@tanstack/react-query";
import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, type Job, type UploadMode } from "@/lib/api";
import { cn } from "@/lib/utils";

const ACCEPT = ".csv,.tsv,.xlsx,.xls,.json";
const DEFAULT_LIMITS = { max_upload_mb: 2048, max_spreadsheet_mb: 50 }; // until the API answers

const size = (mb: number) => (mb >= 1024 ? `${+(mb / 1024).toFixed(1)} GB` : `${mb} MB`);

/** Drag & drop (or click) to upload a data file. Calls onUploaded with the job that loads it. */
export function UploadDropzone({ projectId, onUploaded, compact = false, mode = "replace", keyColumn, disabled = false }: {
  projectId: string; onUploaded: (job: Job) => void; compact?: boolean;
  mode?: UploadMode; keyColumn?: string; disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [sent, setSent] = useState(0); // 0–1
  const { data: limits = DEFAULT_LIMITS } = useQuery({ queryKey: ["limits"], queryFn: api.limits, staleTime: Infinity });

  const upload = useMutation({
    mutationFn: (file: File) => api.upload(projectId, file, { mode, key: keyColumn, onProgress: setSent }),
    onMutate: () => setSent(0),
    onSuccess: onUploaded,
    onError: (e) => toast.error(e.message),
  });

  const pick = (files: FileList | null) => {
    const f = files?.[0];
    if (!f || disabled) return;
    const delimited = /\.(csv|tsv)$/i.test(f.name);
    const max = delimited ? limits.max_upload_mb : limits.max_spreadsheet_mb;
    if (f.size > max * 1024 * 1024) {
      const hint = !delimited && limits.max_upload_mb > max ? ". Save it as CSV to upload a bigger file." : "";
      return toast.error(`File is larger than ${size(max)}${hint}`);
    }
    upload.mutate(f);
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={() => !upload.isPending && !disabled && input.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !disabled && input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        compact ? "p-6" : "p-12",
        drag ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40",
        upload.isPending && "pointer-events-none opacity-70",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <input ref={input} type="file" accept={ACCEPT} className="hidden" data-testid="file-input"
        onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {upload.isPending ? <Loader2 className="animate-spin" /> : <FileUp />}
      </div>
      <p className="font-medium">{upload.isPending ? sent < 1 ? `Uploading… ${Math.floor(sent * 100)}%` : "Saving the file…" : "Drop a file here, or click to browse"}</p>
      <p className="text-xs text-muted-foreground">CSV or TSV up to {size(limits.max_upload_mb)} · Excel or JSON up to {size(limits.max_spreadsheet_mb)}</p>
    </div>
  );
}
