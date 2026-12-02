import { readFile, readdir, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
  await readFile(
    path.join(root, "integration/day-scholars-data-manifest.json"),
    "utf8",
  ),
);
const raw = await readFile(
  path.join(root, "private-data/day-scholars.json"),
  "utf8",
);
const rows = JSON.parse(raw);
const hash = createHash("sha256").update(raw).digest("hex");
if (
  hash !== manifest.sha256 ||
  rows.length !== manifest.records ||
  new Set(rows.map((row) => row[0])).size !== rows.length
)
  throw Error("Allocation data does not match its extraction manifest.");
const tracked = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  { cwd: root, encoding: "utf8" },
);
// A deleted file can still appear in git ls-files until the changes are committed.
if (tracked.split("\n").some((file) => /^(private-data|work)\//.test(file)))
  throw Error(
    "Private records or the local integration checkout are exposed to Git.",
  );
for (const directory of ["src", "public", "dist"]) {
  const walk = async (dir) => {
    for (const name of await readdir(dir)) {
      const file = path.join(dir, name);
      if ((await stat(file)).isDirectory()) await walk(file);
      else if (/\.(?:js|jsx|json|html|map|txt)$/i.test(name)) {
        const content = await readFile(file, "utf8");
        if (
          content.includes("dayScholars.json") ||
          content.includes("2026CS10001")
        )
          throw Error(
            `Private data reference or synthetic identity found in ${path.relative(root, file)}`,
          );
        const matches = rows.filter((row) => content.includes(row[0]));
        if (matches.length)
          throw Error(
            `Student allocation entries found in ${path.relative(root, file)} (${matches.length} matches).`,
          );
      }
    }
  };
  await walk(path.join(root, directory));
}
console.log(
  `Verified ${rows.length} private records, ${manifest.hostels} hostels, and no allocation entries in source/static/build files.`,
);
console.log(`Dataset SHA-256: ${hash}`);
