# PulseBoard UI

Web app for PulseBoard: upload data → get a dashboard → (soon) ask an AI analyst → export to Excel.

**Stack:** Vite · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · TanStack Query · React Router · Plotly

## Run

Needs **Node 20.19+** (or 22.12+) and the backend running (`PulseBoard-AI-Agent`, on http://localhost:8000).

```bash
cd PulseBoard-UI
npm install
npm run dev          # http://localhost:3000
```

Port **3000** is fixed on purpose — the backend only accepts browser requests from `FRONTEND_URL` (default `http://localhost:3000`).

Different API URL: `cp .env.example .env` and set `VITE_API_URL`.

| Command | |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm run build` | type-check + production build to `dist/` |
| `npm run preview` | serve the production build on :3000 |
| `npm run typecheck` | TypeScript only |

## Pages

| Route | |
|---|---|
| `/login`, `/register` | auth |
| `/` | projects — search, create (name + domain), delete |
| `/projects/:id` | upload (drag & drop), build progress, **Dashboard** / **Data** tabs, regenerate, export Excel, replace data, show SQL |

## Layout

```
src/
  App.tsx                    routes + providers
  lib/
    api.ts                   typed API client + response types  ← start here
    auth.tsx                 logged-in user (localStorage; real tokens come with backend JWT)
    theme.tsx                light / dark
    format.ts                number + date formatting
  pages/                     AuthPage, ProjectsPage, ProjectPage, NotFoundPage
  components/
    ui/                      shadcn/ui components (button, card, dialog, dropdown-menu, tabs, …)
    layout/                  AppShell (header, theme toggle, account menu), Logo
    project/                 upload dropzone, job progress, data view, create/delete dialogs
    dashboard/
      DashboardView.tsx      12-column grid from the API's widget layout
      WidgetCard.tsx         card frame + menu (show SQL, remove)
      KpiContent.tsx         stat cards
      figures.ts             widget → Plotly figure (all chart types) — pure function
      PlotlyChart.tsx        Plotly, lazy-loaded in its own chunk
      TableContent.tsx       ranking tables
public/topojson/             world map shapes (maps work without any CDN)
```

## Adding shadcn components

`components.json` is set up, so the shadcn CLI works:

```bash
npx shadcn@latest add sheet
```

## Notes

- The dashboard grid uses each widget's `layout {x, y, w, h}` from the API (12 columns, 112px rows) and collapses to one column under 900px.
- Plotly (~1.4 MB gzipped) is only downloaded when a dashboard with charts is opened.
- Ask AI tab is a placeholder until the analyst bot endpoint exists.
- `playground/` is the earlier single-file test page; it's not part of the app build.
