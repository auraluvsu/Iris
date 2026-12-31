/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    // Tests never talk to Neon, whatever .env.local says.
    env: { VITE_NEON_AUTH_URL: "", VITE_NEON_DATA_API_URL: "" },
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
  },
});
