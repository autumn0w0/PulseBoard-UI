# PulseBoard Playground

A single-page test UI for the PulseBoard API, made for manual testing before the real frontend existed.
**For normal use, run the main app instead** (`npm run dev` in `PulseBoard-UI`, see the main README) — the playground
has no Ask AI tab and no dashboard personalisation.
No build step, no dependencies (Plotly loads from its CDN).

## Run

1. Start the backend (in `PulseBoard-AI-Agent`):

   ```bash
   docker compose up -d
   source venv/bin/activate          # Windows: venv\Scripts\activate
   python -m ai_agents.main
   ```

2. Stop the main app if it's running (it also uses port 3000), then serve this folder on port **3000** (the API only accepts browser requests from `FRONTEND_URL`, default `http://localhost:3000`):

   ```bash
   cd PulseBoard-UI/playground
   python3 -m http.server 3000
   ```

3. Open http://localhost:3000

## What you can test

- Register / log in
- Create projects (name + domain), delete projects
- Upload CSV / TSV / Excel / JSON → progress bar while the dashboard is built
- Dashboard: stat cards + all chart types on the 12-column grid, as the API lays them out
  - **Show SQL** — see the query behind each widget
  - hover a widget → **✕** to remove it
  - **Regenerate** — rebuild with AI again
  - **Export Excel**
  - "Built by llm / rules" tells you whether Gemini planned it or the fallback did; rejected AI suggestions are listed
- **Data & columns** — detected type / meaning of every column + preview rows
- **Raw JSON** — the full dashboard API response

Settings (API URL, logged-in user, last project) are remembered in the browser.
Different API URL: change it in the header, or open `http://localhost:3000/?api=http://localhost:8001`.
