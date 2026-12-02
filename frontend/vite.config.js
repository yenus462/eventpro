import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// strictPort: if 5173 is busy, stop instead of silently using another port,
// because the backend only allows requests from http://localhost:5173
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});