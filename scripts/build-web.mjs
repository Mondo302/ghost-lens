// Builds web/dist for same-origin hosting: VITE_API_URL="" makes the client call relative
// paths (/vc/..., /media/...) on the server that serves it.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web");
const r = spawnSync("npm", ["run", "build"], {
  cwd: web, stdio: "inherit", shell: process.platform === "win32",
  env: { ...process.env, VITE_API_URL: "" },
});
process.exit(r.status ?? 1);
