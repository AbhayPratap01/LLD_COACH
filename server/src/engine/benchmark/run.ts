import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { generatedFiles, summary } from "./report.js";

/** npm run benchmark, or npm run benchmark -- --write to update the generated files. */
console.log(summary());

if (process.argv.includes("--write")) {
  const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../docs/evaluation-engine");
  mkdirSync(folder, { recursive: true });
  for (const [name, content] of Object.entries(generatedFiles())) {
    writeFileSync(path.join(folder, name), content);
    console.log(`Wrote docs/evaluation-engine/${name}`);
  }
}
