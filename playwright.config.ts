import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: "e2e", timeout: 60000, use: { baseURL: "http://127.0.0.1:4317" }, webServer: { command: "rm -f /tmp/velmia-e2e.db && npm run build && PORT=4317 DATABASE_PATH=/tmp/velmia-e2e.db SEED_DEMO=1 node dist/main.js", url: "http://127.0.0.1:4317/api/health", reuseExistingServer: false, timeout: 120000 } });
