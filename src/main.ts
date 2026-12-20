import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.js";
import { Db } from "./db.js";
import { shouldSeedDemo } from "./env.js";
import { seedDemo } from "./seed.js";

const db = new Db(process.env.DATABASE_PATH ?? "./velmia.db");
if (shouldSeedDemo()) seedDemo(db);
else if (process.env.SEED_DEMO === "1")
  process.stderr.write(
    "SEED_DEMO ignorado em produção (defina ALLOW_DEMO_IN_PRODUCTION=1 só se for de propósito).\n",
  );
const app = createApp({ db });
app.use("/*", serveStatic({ root: "./dist-web" }));
app.get("*", serveStatic({ path: "./dist-web/index.html" }));
const port = Number(process.env.PORT ?? 4173);
serve({ fetch: app.fetch, port });
