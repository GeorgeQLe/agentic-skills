import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "skill audit "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "scripts"));
  for (const script of ["skill-deps.sh", "skill-deps.mjs", "skill-ship-end-routing-audit.sh"]) {
    copyFileSync(new URL(script, import.meta.url), join(root, "scripts", script));
  }
  return {
    add(name, text) {
      const dir = join(root, "packs", name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "SKILL.md"), text);
    },
    run(...args) {
      return spawnSync("bash", args, { cwd: root, encoding: "utf8" });
    },
  };
}

test("reports missing routes, deduplicates each mirror and excludes archived paths", t => {
  const { run, add } = fixture(t);
  add("base/codex/first", "$second /second /third $first path/ignored /tmp /nested/path");
  add("base/claude/first", "/third /third");
  add("base/claude/second", "text");
  add("base/archive/third", "text");
  const result = run("scripts/skill-deps.sh", "--json");
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout), {
    skills: { first: { deps: ["second"], broken: ["third"] } },
    summary: { total_skills: 3, skills_with_deps: 2, broken_refs: 2 },
  });
  assert.equal(run("scripts/skill-deps.sh", "--broken").stdout, "first -> third (not found)\n");
  assert.match(run("scripts/skill-deps.sh", "--dot").stdout, /style=dashed/);
  add("base/codex/third", "text");
  assert.equal(run("scripts/skill-deps.sh").status, 0);
  assert.equal(run("scripts/skill-deps.sh", "--invalid").status, 2);
});

test("routing failures print repository-relative paths", t => {
  const { run, add } = fixture(t);
  for (const lane of ["codex", "claude"]) add("exec-loop/" + lane + "/ship-end", "old");
  const result = run("scripts/skill-ship-end-routing-audit.sh");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /- packs\/exec-loop\/codex\/ship-end\/SKILL.md: missing/);
});
