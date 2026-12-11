import { defineConfig } from "vite";
import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";

// SolidJS + Tailwind CSS frontend inside the Tauri 2 shell — the same
// UI stack OpenCode uses. Tauri loads http://localhost:5173 in dev and
// the static `dist/` build in production (see src-tauri/tauri.conf.json).
export default defineConfig({
  plugins: [solid(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
  },
});
