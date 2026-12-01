import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, ArrowUp, Bot, Check, Code2, LayoutDashboard, Loader2, MessageSquarePlus, Paintbrush, Sparkles, Undo2,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChartContent } from "@/components/dashboard/ChartContent";
import { KpiContent } from "@/components/dashboard/KpiContent";
import { TableContent } from "@/components/dashboard/TableContent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type ChartWidget, type ChatMessage, type ChatWidget, type KpiWidget } from "@/lib/api";
import { cn } from "@/lib/utils";

const LAYOUT = { x: 0, y: 0, w: 12, h: 4 };
const THINKING = ["Reading your question…", "Working out what to do…", "Running it on your data…", "Writing the answer…"];

/** Minimal markdown: **bold** and line breaks (the bot is told to use nothing else). */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
            part.startsWith("**") && part.endsWith("**") && part.length > 4
              ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
              : <Fragment key={i}>{part}</Fragment>)}
        </Fragment>
      ))}
    </>
  );
}

function AnswerVisual({ w }: { w: ChatWidget }) {
  if (w.type === "kpi") {
    return (
      <div className="flex w-fit min-w-56 max-w-full rounded-xl border bg-card px-4 py-3 shadow-xs">
        <KpiContent w={{ ...(w as KpiWidget), id: "chat", layout: LAYOUT }} />
      </div>
    );
  }
  const chart = { ...(w as ChartWidget), id: "chat", layout: LAYOUT };
  if (!chart.data?.rows.length) return null;
  const isTable = w.type === "table";
  const rows = chart.data.rows.length;
  return (
    <div className="rounded-xl border bg-card px-3.5 pt-3 pb-2 shadow-xs">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h4 className="truncate text-sm font-semibold" title={w.title}>{w.title}</h4>
        {isTable && <span className="shrink-0 text-[11px] text-muted-foreground">{rows}{w.truncated ? "+" : ""} rows</span>}
      </div>
      <div className={cn(isTable ? "max-h-80" : "h-72", "flex min-h-0 flex-col")} style={isTable ? { height: Math.min(320, 34 + rows * 25) } : undefined}>
        {isTable ? <TableContent w={chart} /> : <ChartContent w={chart} />}
      </div>
    </div>
  );
}

function AssistantMessage({
  m, projectId, isLast, onAsk, onOpenDashboard, busy,
}: {
  m: ChatMessage; projectId: string; isLast: boolean; busy: boolean;
  onAsk: (q: string) => void; onOpenDashboard: () => void;
}) {
  const qc = useQueryClient();
  const [showSql, setShowSql] = useState(false);
  const add = useMutation({
    mutationFn: () => api.addToDashboard(projectId, m.id),
    onSuccess: (r) => {
      qc.setQueryData<{ messages: ChatMessage[]; suggestions: string[] }>(["chat", projectId], (prev) => prev && {
        ...prev, messages: prev.messages.map((x) => (x.id === m.id ? { ...x, added_widget_id: r.widget_id } : x)),
      });
      qc.invalidateQueries({ queryKey: ["dashboard", projectId] });
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      toast.success(r.already_added ? "Already on the dashboard" : "Added to dashboard", {
        action: { label: "View", onClick: onOpenDashboard },
      });
    },
    onError: (e) => toast.error(e.message),
  });
  const added = !!m.added_widget_id;
  const [undone, setUndone] = useState(false);
  const undo = useMutation({
    mutationFn: () => api.undoDashboard(projectId),
    onSuccess: () => {
      setUndone(true);
      qc.invalidateQueries({ queryKey: ["dashboard", projectId] });
      toast.success("Undone");
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="flex gap-3" data-role="assistant">
      <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Bot className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="text-sm leading-relaxed"><RichText text={m.content} /></p>

        {m.widget && <AnswerVisual w={m.widget} />}

        {m.edit && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
              <Paintbrush className="size-3.5" /> {undone ? "Change undone" : "Dashboard updated"}
            </span>
            <Button size="sm" variant="outline" onClick={onOpenDashboard}><LayoutDashboard /> View dashboard</Button>
            {isLast && !undone && (
              <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={undo.isPending} onClick={() => undo.mutate()}>
                {undo.isPending ? <Loader2 className="animate-spin" /> : <Undo2 />} Undo
              </Button>
            )}
          </div>
        )}

        {m.error && m.sql && (
          <p className="flex items-center gap-1.5 text-xs text-destructive"><AlertTriangle className="size-3.5" /> {m.error}</p>
        )}

        {(m.widget || m.sql) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {m.widget && (
              <Button size="sm" variant={added ? "secondary" : "outline"} disabled={add.isPending} onClick={() => (added ? onOpenDashboard() : add.mutate())}>
                {add.isPending ? <Loader2 className="animate-spin" /> : added ? <Check /> : <LayoutDashboard />}
                {added ? "On dashboard" : "Add to dashboard"}
              </Button>
            )}
            {m.sql && (
              <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setShowSql((s) => !s)}>
                <Code2 /> {showSql ? "Hide SQL" : "SQL"}
              </Button>
            )}
          </div>
        )}
        {showSql && m.sql && (
          <pre className="overflow-auto rounded-md bg-slate-950 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200">{m.sql}</pre>
        )}

        {isLast && m.follow_ups.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {m.follow_ups.map((q) => (
              <button key={q} disabled={busy} onClick={() => onAsk(q)}
                className="rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Thinking() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, THINKING.length - 1)), 1800);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex gap-3" data-role="thinking">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Bot className="size-4" />
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> {THINKING[step]}
      </div>
    </div>
  );
}

export function ChatView({ projectId, filename, onOpenDashboard }: {
  projectId: string; filename?: string; onOpenDashboard: () => void;
}) {
  const qc = useQueryClient();
  const key = ["chat", projectId];
  const { data, isLoading, error } = useQuery({ queryKey: key, queryFn: () => api.chat(projectId) });
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const ask = useMutation({
    mutationFn: (q: string) => api.ask(projectId, q),
    onMutate: (q) => setPending(q),
    onSuccess: (msg, q) => {
      if (msg.edit) qc.invalidateQueries({ queryKey: ["dashboard", projectId] });
      qc.setQueryData<{ messages: ChatMessage[]; suggestions: string[] }>(key, (prev) => {
        const user: ChatMessage = { id: `local-${msg.id}`, role: "user", content: q, created_at: null, sql: null, widget: null, follow_ups: [], error: null, added_widget_id: null };
        return { suggestions: prev?.suggestions ?? [], messages: [...(prev?.messages ?? []), user, msg] };
      });
    },
    onError: (e, q) => {
      toast.error(e.message);
      setInput(q);
    },
    onSettled: () => {
      setPending(null);
      inputRef.current?.focus();
    },
  });

  const clear = useMutation({
    mutationFn: () => api.clearChat(projectId),
    onSuccess: () => qc.setQueryData<{ messages: ChatMessage[]; suggestions: string[] }>(key, (p) => ({ suggestions: p?.suggestions ?? [], messages: [] })),
    onError: (e) => toast.error(e.message),
  });

  const messages = data?.messages ?? [];
  const busy = ask.isPending;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  // auto-grow the textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const submit = (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setInput("");
    ask.mutate(question);
  };

  if (isLoading) return <Skeleton className="h-[60vh] rounded-xl" />;
  if (error) return <p className="text-sm text-destructive">{error.message}</p>;

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const empty = messages.length === 0 && !pending;

  return (
    <div className="flex h-[calc(100vh-15rem)] min-h-[480px] flex-col overflow-hidden rounded-xl border bg-card/50">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-primary" /> AI data analyst
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline">· answers come from SQL run on your data</span>
        </div>
        {messages.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => clear.mutate()} disabled={busy || clear.isPending}>
            <MessageSquarePlus /> New chat
          </Button>
        )}
      </div>

      {/* Messages */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5" data-testid="chat-messages">
        {empty ? (
          <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot className="size-6" /></div>
            <div>
              <h3 className="font-semibold">Ask anything about {filename ?? "your data"}</h3>
              <p className="text-sm text-muted-foreground">Totals, rankings, trends, comparisons — you get the answer, a chart and the SQL behind it.
                You can also change the dashboard: “make the type chart a pie”, “colour it green”, “move it to the top”.</p>
            </div>
            {!!data?.suggestions.length && (
              <div className="flex flex-wrap justify-center gap-2">
                {data.suggestions.map((q) => (
                  <button key={q} onClick={() => submit(q)}
                    className="rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground shadow-xs transition-colors hover:border-primary/40 hover:text-foreground">
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((m) => m.role === "user" ? (
              <div key={m.id} className="flex justify-end" data-role="user">
                <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm whitespace-pre-wrap text-primary-foreground">{m.content}</div>
              </div>
            ) : (
              <AssistantMessage key={m.id} m={m} projectId={projectId} isLast={m.id === lastAssistant && !pending}
                busy={busy} onAsk={submit} onOpenDashboard={onOpenDashboard} />
            ))}
            {pending && (
              <>
                <div className="flex justify-end" data-role="user">
                  <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm whitespace-pre-wrap text-primary-foreground">{pending}</div>
                </div>
                <Thinking />
              </>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form className="border-t bg-card p-3" onSubmit={(e) => { e.preventDefault(); submit(input); }}>
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border bg-background px-3 py-2 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(input);
              }
            }}
            placeholder="Ask about your data, or tell me how to change the dashboard…"
            aria-label="Question"
            className="max-h-40 min-h-6 flex-1 resize-none bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="icon-sm" disabled={!input.trim() || busy} aria-label="Send">
            {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
        <p className="mx-auto mt-1.5 max-w-3xl text-center text-[11px] text-muted-foreground">Enter to send · Shift+Enter for a new line · check the SQL for anything important</p>
      </form>
    </div>
  );
}
