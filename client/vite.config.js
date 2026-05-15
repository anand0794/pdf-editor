import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "pdf-lib": ["pdf-lib"],
          "react-pdf": ["react-pdf", "pdfjs-dist"],
          "fabric": ["fabric"],
          "vendor": ["react", "react-dom"],
        },
      },
    },
  },
});
