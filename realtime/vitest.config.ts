import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Same mapping as tsconfig `paths`: the shared contract lives in web/lib/net, the chat filter in web/lib/moderation.
    alias: {
      "@net": fileURLToPath(new URL("../web/lib/net", import.meta.url)),
      "@moderation": fileURLToPath(new URL("../web/lib/moderation", import.meta.url)),
      // The web app's own alias, for the moderation end-to-end test that runs web's routes against this server.
      "@": fileURLToPath(new URL("../web", import.meta.url)),
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
    // Each file boots its own server on its own port; keep the suite small on the shared Mac mini.
    maxWorkers: 2,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
