import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Terviq frontend build configuration.
// The production bundle is served by Cloudflare Pages / Workers static assets.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
