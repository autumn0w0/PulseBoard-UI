# PulseBoard UI

Web app for PulseBoard: upload data → get a dashboard built by AI → ask an AI data analyst → personalise it → export to Excel.

This is the **frontend**. It needs the API from [PulseBoard-AI-Agent](https://github.com/autumn0w0/PulseBoard-AI-Agent) running — set that up first (its README has the full walkthrough).

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · TanStack Query · React Router · Plotly

---

## Quick start

Needs **Node 20.19+** (or 22.12+) — check with `node --version`.

```bash
# 1. Backend running? This should return "database": "ok"
curl http://localhost:8000/health

# 2. Frontend
git clone https://github.com/autumn0w0/PulseBoard-UI.git
cd PulseBoard-UI
npm install
npm run dev          # http://localhost:3000
```

Open **http://localhost:3000** → **Sign up** → **New project** → drop a CSV / Excel / JSON file → the dashboard is built in under a minute (very large files take longer).
CSV and TSV files can be up to 2 GB, Excel and JSON up to 50 MB; the limits come from the API.

Port **3000** is fixed on purpose: the backend only accepts browser requests from `FRONTEND_URL` (default `http://localhost:3000`).
If you change the port, add the new URL to `FRONTEND_URL` in the backend's `.env`.

### API somewhere else?

```bash
cp .env.example .env     # then set VITE_API_URL, e.g. http://localhost:8001
```

Restart `npm run dev` after changing `.env`.

| Command | |
|---|---|
| `npm run dev` | dev server with hot reload on :3000 |
| `npm run build` | type-check + production build to `dist/` |
| `npm run preview` | serve the production build on :3000 |
| `npm run typecheck` | TypeScript only |

### Troubleshooting

| Problem | Fix |
|---|---|
| Header shows "API offline" / "Can't reach the API" | Start the backend (`python -m ai_agents.main`) or fix `VITE_API_URL` |
| "The database needs an update" | Run `alembic upgrade head` in the backend folder, then restart the API |
| Header shows "DB issue" | Backend is up but Postgres isn't — `docker compose up -d` in the backend folder |
| CORS errors in the browser console | The UI must run on a URL listed in the backend's `FRONTEND_URL` |
| `Port 3000 is in use` | Stop the other app, or change the port in `vite.config.ts` **and** the backend's `FRONTEND_URL` |

---

## Using the app

| Where | What you can do |
|---|---|
| **Projects** (`/`) | search, create (name + domain), delete |
| **Project → Dashboard** | KPI cards + charts; **Regenerate**, **Export Excel**, **Show SQL** |
| **⋯ → Add or replace data** | **Add rows**, **Update and add rows** (matched on a column such as Order ID) or **Replace everything**. The first two keep the dashboard and chat. Upload progress survives a page reload |
| **Project → Data** | detected type and meaning of each column, preview rows |
| **Project → Quality** | unreadable values, duplicates, placeholders, empty columns; history of every upload |
| **⋯ → Send to BigQuery** | copy the data to your Google Cloud project, partitioned and clustered, with a check of every column. Off until the backend has a `BIGQUERY_PROJECT` |
| **Project → Ask AI** | ask questions in plain English → answer + chart / table + the SQL behind it; **Add to dashboard** |

### Personalising the dashboard

- **⋯ menu on a card** → Chart type (only types that fit the data), Colour, Width (small / medium / large / full), Rename, Move to start / end, Remove. Double-click a title to rename it.
- **Drag** a card by its grip handle (left of the title, shown on hover) and drop it on another card to take its place. KPI cards move within the KPI row.
- **Colours** (top right of the dashboard) → colour theme for the whole dashboard.
- **Undo** (top right, or the Undo button on every change notification) — up to 10 steps.
- **Or just ask in Ask AI:** *"make the Pokémon by type chart a pie chart"*, *"colour it dark green"*, *"move the scatter plot to the top"*, *"make it full width"*, *"use warmer colours"*, *"undo"*.

**Regenerate** builds a fresh dashboard and drops these edits (the colour theme is kept).

---

## Code layout

```
src/
  App.tsx                    routes + providers
  lib/
    api.ts                   typed API client + response types  ← start here
    auth.tsx                 logged-in user (localStorage; real tokens come with backend JWT)
    theme.tsx                light / dark mode
    format.ts                number + date formatting
  pages/                     AuthPage, ProjectsPage, ProjectPage, NotFoundPage
  components/
    ui/                      shadcn/ui components (button, dialog, dropdown-menu incl. submenus, tabs, …)
    layout/                  AppShell (header, API status, theme toggle, account menu), Logo
    project/                 upload dropzone, job progress, data view, data quality + load history, add/update/replace data, BigQuery copy, create/delete dialogs
    dashboard/
      DashboardView.tsx      grid, drag & drop, colour theme picker, undo; sends edit ops
      WidgetCard.tsx         card frame + ⋯ menu (type, colour, width, rename, move, SQL, remove)
      KpiContent.tsx         stat cards
      figures.ts             widget → Plotly figure (all chart types, theme colours) — pure function
      palette.ts             dashboard colour theme (React context)
      ChartContent.tsx       chart wrapper
      PlotlyChart.tsx        Plotly, lazy-loaded in its own chunk
      TableContent.tsx       ranking tables
    chat/ChatView.tsx        Ask AI tab: answers, charts, SQL, add to dashboard, dashboard-edit card
public/topojson/             world map shapes (maps work without any CDN)
playground/                  older single-file test page (not part of the app)
```

## Notes

- The dashboard grid uses each widget's `layout {x, y, w, h}` from the API (12 columns, 92px rows) and collapses to one column under 900px.
- All dashboard edits go to `POST /api/projects/{id}/dashboard/edit` — the same ops the AI chat uses. Colour, rename and remove show instantly; the rest refresh from the API.
- Plotly (~1.4 MB gzipped) is only downloaded when a dashboard with charts is opened.
- Login is a convenience session only until the backend adds JWT auth — run locally, don't deploy publicly yet.

## Adding shadcn components

`components.json` is set up, so the shadcn CLI works:

```bash
npx shadcn@latest add sheet
```
