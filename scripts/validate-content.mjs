// Validates data/content.json against the v2 schemas (used in CI and locally).
// Exit code 1 with a readable report when any record is invalid.
import { readFileSync } from "node:fs";
import { validateContent } from "../lib/schema.js";

const path = new URL("../data/content.json", import.meta.url);
const content = JSON.parse(readFileSync(path, "utf8"));
const errors = validateContent(content);
if (errors.length) {
  console.error(`data/content.json is INVALID (${errors.length} problem(s)):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  `data/content.json OK (schema v${content.schemaVersion ?? 1}): ` +
  `${content.papers?.length ?? 0} publications, ${content.projects?.length ?? 0} projects, ` +
  `${content.articles?.length ?? 0} articles, ${content.certificates?.length ?? 0} certificates, ` +
  `${content.researchProjects?.length ?? 0} research projects, ${content.courses?.length ?? 0} courses, ` +
  `${content.experience?.length ?? 0} experience records`
);
