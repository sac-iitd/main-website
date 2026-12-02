import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Local Nexus integration. The browser uses the production URL paths.
      "/nexus/api": {
        target: "http://127.0.0.1:5051",
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/nexus/, ""),
      },
    },
  },
});
