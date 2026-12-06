import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const proxy = {
  "/api": process.env.CITYSCOPE_API_TARGET || "http://127.0.0.1:8080",
};

export default defineConfig({
  plugins: [react()],
  server: {
    strictPort: true,
    proxy,
  },
  preview: { proxy },
});
