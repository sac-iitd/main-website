import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backend = path.join(root, "work/nexus/backend");
if (!existsSync(path.join(backend, "node_modules")))
  throw Error(
    "Prepare the isolated Nexus checkout and install its backend dependencies first. See integration/README.md.",
  );
for (const args of [
  ["--test", "src/day-scholars/portal.test.cjs"],
  [
    "node_modules/jest/bin/jest.js",
    "src/day-scholars/callback.spec.js",
    "--runInBand",
  ],
]) {
  const result = spawnSync(process.execPath, args, {
    cwd: backend,
    stdio: "inherit",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
