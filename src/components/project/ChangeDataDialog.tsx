import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { UploadDropzone } from "@/components/project/UploadDropzone";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, type Job, type UploadMode } from "@/lib/api";
import { cn } from "@/lib/utils";

const MODES: { value: UploadMode; title: string; text: string }[] = [
  { value: "append", title: "Add rows", text: "Put the file's rows after the current ones. Your dashboard stays, with new numbers." },
  { value: "upsert", title: "Update and add rows", text: "Rows that are already there are replaced, new ones are added. Your dashboard stays, with new numbers." },
  { value: "replace", title: "Replace everything", text: "Remove the current data, build a new dashboard and clear the Ask AI chat." },
];

/** Add to, update or replace a project's data with a new file. */
export function ChangeDataDialog({ projectId, open, onOpenChange, onUploaded }: {
  projectId: string; open: boolean; onOpenChange: (open: boolean) => void; onUploaded: (job: Job) => void;
}) {
  const [mode, setMode] = useState<UploadMode>("append");
  const [picked, setPicked] = useState<string>();
  const { data } = useQuery({ queryKey: ["dataset", projectId], queryFn: () => api.dataset(projectId, 50), enabled: open });

  const columns = data?.columns ?? [];
  // the obvious choice: an ID column where every row has its own value
  const suggested = columns.find((c) => c.semantic === "id" && c.distinct_count === data?.row_count)?.name;
  const key = picked ?? suggested;
  const keyColumn = columns.find((c) => c.name === key);
  const repeats = keyColumn && data && keyColumn.distinct_count + keyColumn.null_count < data.row_count;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add or replace data</DialogTitle>
          <DialogDescription>If the file can't be read, nothing changes.</DialogDescription>
        </DialogHeader>
        <div role="radiogroup" aria-label="What to do with the file" className="space-y-2">
          {MODES.map((m) => (
            <label key={m.value} className={cn(
              "flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              mode === m.value ? "border-primary bg-primary/5" : "hover:bg-muted/40",
            )}>
              <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)}
                className="mt-1 accent-primary outline-none" />
              <span>
                <span className="block text-sm font-medium">{m.title}</span>
                <span className="block text-sm text-muted-foreground">{m.text}</span>
              </span>
            </label>
          ))}
        </div>
        {mode === "upsert" && (
          <div className="space-y-2">
            <Label htmlFor="key-column">Column that identifies a row</Label>
            <Select value={key ?? ""} onValueChange={setPicked}>
              <SelectTrigger id="key-column"><SelectValue placeholder="Choose a column, e.g. Order ID" /></SelectTrigger>
              <SelectContent>
                {columns.map((c) => <SelectItem key={c.name} value={c.name}>{c.original_name}</SelectItem>)}
              </SelectContent>
            </Select>
            {repeats && (
              <p className="text-xs text-warning">
                {keyColumn.original_name} has repeated values, so one new row can replace several current ones.
              </p>
            )}
          </div>
        )}
        <UploadDropzone projectId={projectId} onUploaded={onUploaded} mode={mode} keyColumn={key} compact
          disabled={mode === "upsert" && !key} />
      </DialogContent>
    </Dialog>
  );
}
