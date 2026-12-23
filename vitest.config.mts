import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vitest config. Kept minimal: we only test plain TypeScript logic for now.
// The alias mirrors tsconfig.json so tests can import "@/lib/..." like app code does.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
