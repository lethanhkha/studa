import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(process.env.VITE_APP_VERSION || "1.0.0"),
    __APP_VERSION_CODE__: JSON.stringify(Number(process.env.VITE_APP_VERSION_CODE || 1)),
    __APP_COMMIT_SHA__: JSON.stringify(process.env.VITE_APP_COMMIT_SHA || "dev"),
  },
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3300",
        changeOrigin: true,
      },
    },
  },
});
