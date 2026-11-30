import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8787);
const { app } = createApp({
  lensesDir: process.env.LENSES_DIR ?? path.resolve(here, "../../lenses"),
  dataDir: process.env.DATA_DIR ?? path.resolve(here, "../data"),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
});
app.listen(port, () => console.log(`Ghost Lens catalog on http://localhost:${port}`));
