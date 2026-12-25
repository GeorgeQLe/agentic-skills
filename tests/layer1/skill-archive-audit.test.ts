import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("checks a final changelog heading without a trailing newline", () => {
  const root = mkdtempSync(join(tmpdir(), "archive-audit-"));
  try {
    const script = "scripts/skill-archive-audit.sh";
    const skill = join(root, "packs/base/codex/sample");
    mkdirSync(join(root, "scripts"));
    mkdirSync(skill, { recursive: true });
    copyFileSync(resolve(import.meta.dirname, "../..", script), join(root, script));
    writeFileSync(join(skill, "SKILL.md"), "---\nversion: v2.3\n---\n");
    writeFileSync(join(skill, "CHANGELOG.md"), "## v2.3\n## v2.2");

    const result = spawnSync("bash", [script, "--strict", "--json"], {
      cwd: root,
      encoding: "utf8",
    });
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout).details).toEqual([
      "packs/base/codex/sample: missing archive/v2.2/SKILL.md (current is v2.3)",
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
