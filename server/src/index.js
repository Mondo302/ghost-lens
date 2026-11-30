import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = process.env;
const production = env.NODE_ENV === "production";
const port = Number(env.PORT ?? 8787);
// Behind Cloudflare Tunnel the app listens on loopback only; HTTPS is done by Cloudflare.
const host = env.HOST ?? (production ? "127.0.0.1" : "localhost");
const { app } = createApp({
  lensesDir: env.LENSES_DIR ?? path.resolve(here, "../../lenses"),
  dataDir: env.DATA_DIR ?? path.resolve(here, "../data"),
  webOrigin: env.WEB_ORIGIN ?? "http://localhost:5173",
  production,
  webDist: production ? (env.WEB_DIST ?? path.resolve(here, "../../web/dist")) : env.WEB_DIST,
  trustCf: env.TRUST_CF === "1",
});
app.listen(port, host, () => console.log(`Ghost Lens on http://${host}:${port}${production ? " (production)" : ""}`));
