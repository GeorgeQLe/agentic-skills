import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const mode = process.argv[2] || "default";
if (process.argv.length > 3 || !["default", "--broken", "--dot", "--json"].includes(mode)) {
  console.error("Usage: skill-deps.sh [--broken|--dot|--json]");
  process.exit(2);
}

function* skillFiles(root) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory() && entry.name !== "archive") yield* skillFiles(path);
    if (entry.isFile() && entry.name === "SKILL.md") yield path;
  }
}

const files = [...skillFiles(fileURLToPath(new URL("../packs", import.meta.url)))].sort();
const names = new Set(files.map(file => basename(dirname(file))));
const ignored = new Set([
  // Session commands, placeholders, paths and examples.
  "reload-skills", "clear", "path", "glob", "tmp", "skill", "skill-name",
  "reports", "research", "benchmarks", "plan", "freeform",
  // Hibernated or future routes and the code-review pack.
  "analyze-session", "exec-kanban", "ship-kanban", "ship-end-kanban",
  "mono-migrate", "code-review",
]);

// Count each mirror separately, but combine its edges in the named graph.
const graph = new Map();
const summary = { total_skills: files.length, skills_with_deps: 0, broken_refs: 0 };
const command = /(?:^|[\s`"'(|>:,])[/\$]([a-z][a-z0-9-]+)(?![a-zA-Z0-9_/.\-:*\]])/gm;
for (const file of files) {
  const name = basename(dirname(file));
  const refs = new Set();
  for (const [, ref] of readFileSync(file, "utf8").matchAll(command)) {
    if (ref !== name && !ignored.has(ref)) refs.add(ref);
  }
  if (!refs.size) continue;
  summary.skills_with_deps++;
  const edges = graph.get(name) || { deps: new Set(), broken: new Set() };
  for (const ref of refs) {
    if (names.has(ref)) edges.deps.add(ref);
    else {
      edges.broken.add(ref);
      summary.broken_refs++;
    }
  }
  graph.set(name, edges);
}

const skills = Object.fromEntries([...graph.keys()].sort().map(name => {
  const { deps, broken } = graph.get(name);
  return [name, { deps: [...deps].sort(), broken: [...broken].sort() }];
}));
const rows = Object.entries(skills);
if (mode === "--json") {
  console.log(JSON.stringify({ skills, summary }, null, 2));
} else if (mode === "--dot") {
  console.log("digraph skills {\n  rankdir=LR;\n  node [shape=box, style=rounded];");
  for (const [name, { deps, broken }] of rows) {
    for (const dep of deps) console.log(`  "${name}" -> "${dep}";`);
    for (const dep of broken) console.log(`  "${name}" -> "${dep}" [style=dashed, color=red];`);
  }
  console.log("}");
} else {
  if (mode === "default") {
    for (const [name, { deps }] of rows) {
      if (deps.length) console.log(`${name} -> ${deps.join(", ")}`);
    }
    if (summary.broken_refs) console.log("\nBROKEN REFERENCES:");
  }
  const indent = mode === "default" ? "  " : "";
  for (const [name, { broken }] of rows) {
    for (const dep of broken) console.log(`${indent}${name} -> ${dep} (not found)`);
  }
  if (mode === "default") {
    console.log(`\nSummary: ${files.length} skills, ${summary.skills_with_deps} with dependencies, ${summary.broken_refs} broken refs`);
  } else if (!summary.broken_refs) console.log("No broken references found.");
}
if (summary.broken_refs) process.exitCode = 1;
