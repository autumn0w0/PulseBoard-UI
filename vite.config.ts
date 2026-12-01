import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // Port 3000 matches FRONTEND_URL in the backend's .env (CORS)
  server: { port: 3000, strictPort: true },
  preview: { port: 3000, strictPort: true },
  build: {
    chunkSizeWarningLimit: 6000, // plotly is big, but it's lazy-loaded in its own chunk
  },
});
