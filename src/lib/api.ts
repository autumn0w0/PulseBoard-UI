/**
 * Typed client for the PulseBoard API (FastAPI backend).
 * Base URL comes from VITE_API_URL (default http://localhost:8000).
 */

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:8000";

// ---------------------------------------------------------------------------
// Types (mirror ai_agents/api/routes.py)
// ---------------------------------------------------------------------------
export interface User {
  user_id: string;
  email: string;
  name: string;
  created_at: string | null;
}

export type ProjectStatus = "empty" | "uploaded" | "processing" | "ready" | "failed";

export interface Project {
  project_id: string;
  user_id: string;
  name: string;
  domain: string;
  status: ProjectStatus;
  created_at: string | null;
  last_used_at: string | null;
  has_dashboard: boolean;
  dataset: { filename: string; row_count: number; column_count: number; uploaded_at: string | null } | null;
}

export interface ColumnProfile {
  name: string;
  original_name: string;
  dtype: "integer" | "float" | "boolean" | "date" | "datetime" | "text";
  pg_type: string;
  semantic: "measure" | "category" | "label" | "time" | "geo" | "id" | "free_text";
  geo_type?: string;
  unit_hint?: "currency" | "percent";
  is_percent?: boolean;
  null_count: number;
  distinct_count: number;
  min?: number | string;
  max?: number | string;
  mean?: number;
  sum?: number;
  top_values?: { value: string; count: number }[];
  sample_values?: unknown[];
}

export type Cell = string | number | boolean | null;

export interface QueryResult {
  columns: string[];
  rows: Cell[][];
  truncated?: boolean;
}

export interface Dataset {
  filename: string;
  row_count: number;
  uploaded_at: string | null;
  columns: ColumnProfile[];
  preview: QueryResult;
}

export interface Job {
  job_id: string;
  project_id: string;
  kind: string;
  status: "queued" | "running" | "done" | "failed";
  progress: number;
  step: string | null;
  error: string | null;
}

export type ValueFormat = "number" | "currency" | "percent" | "text";
export type ChartType =
  | "bar" | "horizontal_bar" | "line" | "area" | "pie" | "scatter"
  | "histogram" | "heatmap" | "map" | "table";

export interface Layout { x: number; y: number; w: number; h: number; /** width the user picked (manual layout) */ picked_w?: number }

export interface KpiData {
  value: number | string | null;
  label?: string | null;
  previous?: number | null;
  change_pct?: number;
}

interface WidgetBase {
  id: string;
  title: string;
  description?: string | null;
  layout: Layout;
  sql?: string; // only with ?debug=true
  error?: string;
  /** personalisation: own colour instead of the theme's */
  style?: { color?: string };
  /** chart types this widget can be switched to */
  alt_types?: ChartType[];
  source?: string;
}

export interface KpiWidget extends WidgetBase {
  type: "kpi";
  kind: string;
  subtitle?: string | null;
  format: ValueFormat;
  /** stored numbers are in thousands / millions / billions (e.g. "Box Office (M)") */
  scale?: number;
  data: KpiData | null;
}

export interface ChartEncoding {
  x?: string;
  y?: string;
  series?: string | null;
  x_type?: "category" | "time" | "number";
  time_grain?: "day" | "week" | "month" | "quarter" | "year";
  format?: ValueFormat;
  x_label?: string;
  y_label?: string;
  label?: string | null;
  value?: string | null;
  map_type?: "choropleth" | "points";
  location_type?: string;
  value_label?: string;
  columns?: string[];
  column_labels?: string[];
  /** value axis numbers are in thousands / millions / billions */
  scale?: number;
  /** same for numeric x (scatter, histogram) */
  x_scale?: number;
}

export interface ChartWidget extends WidgetBase {
  type: ChartType;
  x?: string;
  y?: string | null;
  agg?: string;
  encoding: ChartEncoding;
  data: QueryResult | null;
}

export type Widget = KpiWidget | ChartWidget;

export interface Dashboard {
  project_id: string;
  project_name: string;
  generated_at: string;
  generated_by: "llm" | "rules" | "llm+rules";
  dataset: { filename: string; row_count: number } | null;
  widgets: Widget[];
  skipped: string[];
  theme: { palette: string; colors: string[] };
  palettes: Record<string, string[]>;
  layout_mode: "auto" | "manual";
  can_undo: boolean;
}

/** Dashboard edits — same ops the AI chat sends (pipelines/dashboard/editor.py). */
export type EditOp =
  | { op: "set_type"; widget: string; type: ChartType }
  | { op: "set_color"; widget: string; color: string | null }
  | { op: "set_palette"; palette: string }
  | { op: "rename"; widget: string; title: string }
  | { op: "move"; widget: string; to?: "top" | "bottom" | "up" | "down"; before?: string; after?: string }
  | { op: "resize"; widget: string; width: "small" | "medium" | "large" | "full" | number }
  | { op: "remove"; widget: string };

export interface EditResult { changes: string[]; can_undo: boolean }

/** Chart / KPI / table attached to an analyst answer — same shape as a dashboard widget, minus layout. */
export type ChatWidget = (Omit<KpiWidget, "layout" | "id"> | Omit<ChartWidget, "layout" | "id">) & { truncated?: boolean };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string | null;
  sql: string | null;
  widget: ChatWidget | null;
  follow_ups: string[];
  error: string | null;
  /** set once the widget was pinned to the dashboard */
  added_widget_id: string | null;
  /** the message changed the dashboard */
  edit?: { changes: string[] } | null;
}

// ---------------------------------------------------------------------------
// Fetch helpers
// ---------------------------------------------------------------------------
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, init);
  } catch {
    throw new ApiError(0, `Can't reach the API at ${API_URL} — is the backend running?`);
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail)) message = body.detail.map((d: { msg: string }) => d.msg.replace(/^Value error, /, "")).join("; ");
      else if (body.detail) message = JSON.stringify(body.detail);
    } catch { /* not JSON */ }
    throw new ApiError(res.status, message);
  }
  return res;
}

const json = async <T>(path: string, init?: RequestInit) => (await request(path, init)).json() as Promise<T>;
const send = <T>(method: string, path: string, body?: unknown) =>
  json<T>(path, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------
export const api = {
  health: () => json<{ status: string; database: string; version: string }>("/health"),

  register: (b: { email: string; first_name: string; last_name: string; password: string }) =>
    send<{ user: User }>("POST", "/api/users/register", b).then((r) => r.user),
  login: (b: { email: string; password: string }) => send<{ user: User }>("POST", "/api/users/login", b).then((r) => r.user),

  projects: (userId: string) => json<{ projects: Project[] }>(`/api/users/${userId}/projects`).then((r) => r.projects),
  project: (id: string) => json<{ project: Project }>(`/api/projects/${id}`).then((r) => r.project),
  createProject: (b: { user_id: string; name: string; domain: string }) =>
    send<{ project: Project }>("POST", "/api/projects", b).then((r) => r.project),
  deleteProject: (id: string) => send<unknown>("DELETE", `/api/projects/${id}`),

  upload: (id: string, file: File, generate = true) => {
    const fd = new FormData();
    fd.append("file", file);
    return json<{ row_count: number; columns: ColumnProfile[]; job: Job | null }>(
      `/api/projects/${id}/upload?generate_dashboard=${generate}`, { method: "POST", body: fd });
  },
  dataset: (id: string, previewRows = 50) => json<Dataset>(`/api/projects/${id}/dataset?preview_rows=${previewRows}`),

  dashboard: (id: string, debug = false) => json<Dashboard>(`/api/projects/${id}/dashboard?debug=${debug}`),
  regenerate: (id: string) => send<{ job: Job }>("POST", `/api/projects/${id}/dashboard/generate`).then((r) => r.job),
  job: (jobId: string) => json<{ job: Job }>(`/api/jobs/${jobId}`).then((r) => r.job),
  deleteWidget: (id: string, widgetId: string) => send<EditResult>("DELETE", `/api/projects/${id}/dashboard/widgets/${widgetId}`),
  editDashboard: (id: string, ops: EditOp[]) => send<EditResult>("POST", `/api/projects/${id}/dashboard/edit`, { ops }),
  undoDashboard: (id: string) => send<EditResult>("POST", `/api/projects/${id}/dashboard/undo`),
  exportDashboard: async (id: string) => {
    const res = await request(`/api/projects/${id}/dashboard/export`);
    const name = res.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "dashboard.xlsx";
    return { blob: await res.blob(), name };
  },

  chat: (id: string) => json<{ messages: ChatMessage[]; suggestions: string[] }>(`/api/projects/${id}/chat`),
  ask: (id: string, question: string) =>
    send<{ message: ChatMessage }>("POST", `/api/projects/${id}/chat`, { question }).then((r) => r.message),
  clearChat: (id: string) => send<{ deleted: number }>("DELETE", `/api/projects/${id}/chat`),
  addToDashboard: (id: string, messageId: string) =>
    send<{ widget_id: string; already_added: boolean }>("POST", `/api/projects/${id}/chat/${messageId}/add-to-dashboard`),
};
