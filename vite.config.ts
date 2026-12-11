import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Sin prefijo VITE_: la clave solo se lee aquí (Node) y nunca llega al navegador.
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react()],
    server: {
      proxy: {
        // Solo desarrollo: imita a api/fires.ts de Vercel.
        "/api/fires": {
          target: "https://firms.modaps.eosdis.nasa.gov",
          changeOrigin: true,
          rewrite: (path: string) => {
            const q = new URL(path, "http://localhost").searchParams;
            const source = q.get("source") ?? "VIIRS_NOAA20_NRT";
            const bbox = q.get("bbox") ?? "";
            const days = q.get("days") ?? "1";
            return `/api/area/csv/${env.FIRMS_MAP_KEY}/${source}/${bbox}/${days}`;
          },
        },
      },
    },
  };
});