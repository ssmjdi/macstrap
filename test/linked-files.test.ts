import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { copyToRepo, LinkMap, replaceWithLink } from "../src/core/linked-files.ts";

const folder = realpathSync(mkdtempSync(join(tmpdir(), "macstrap-test-")));
afterAll(() => rmSync(folder, { recursive: true }));

/** A repo and a home folder with these files. */
async function setUp(name: string, repo: Record<string, string>, home: Record<string, string>) {
  const paths = { repo: join(folder, name, "repo"), home: join(folder, name, "home") };
  for (const [path, text] of Object.entries(repo)) await Bun.write(join(paths.repo, "home", path), text);
  for (const [path, text] of Object.entries(home)) await Bun.write(join(paths.home, path), text);
  const entries = {
    "~/.claude/rules": { mode: "symlink" },
    "~/.agents/skills": { mode: "symlink" },
    "~/.claude/skills": { source: ".agents/skills", mode: "symlink-each" },
    "~/.agents/AGENTS.md": {},
    "~/.codex/AGENTS.md": { source: ".agents/AGENTS.md" },
  };
  const map = new LinkMap({ root: "home", entries }, paths.repo, paths.home);
  const differences = () => map.differences().map(({ target, inRepo }) => `${relative(paths.home, target)}${inRepo ? "" : " (only here)"}`);
  return { ...paths, map, differences };
}

describe("LinkMap", () => {
  test("links each file, except where mise.toml says otherwise", async () => {
    const { map, home, repo } = await setUp(
      "links",
      { ".zprofile": "", ".agents/AGENTS.md": "", ".agents/skills/tidy/SKILL.md": "", ".claude/rules/.gitkeep": "", ".claude/rules/style.md": "" },
      {},
    );
    const links = map.links().map(({ target, source }) => `${relative(home, target)} -> ${relative(join(repo, "home"), source)}`);
    expect(links.sort()).toEqual([
      ".agents/AGENTS.md -> .agents/AGENTS.md",
      ".agents/skills -> .agents/skills",
      ".claude/rules -> .claude/rules",
      ".claude/skills/tidy/SKILL.md -> .agents/skills/tidy/SKILL.md",
      ".codex/AGENTS.md -> .agents/AGENTS.md",
      ".zprofile -> .zprofile",
    ]);
  });

  test("knows where a new file belongs in the repo", async () => {
    const { map, home, repo } = await setUp("sources", { ".zprofile": "" }, {});
    const sourceOf = (path: string) => relative(join(repo, "home"), map.sourceOf(join(home, path)));
    expect(sourceOf(".config/zed/keymap.json")).toBe(".config/zed/keymap.json");
    expect(sourceOf(".claude/skills/tidy/SKILL.md")).toBe(".agents/skills/tidy/SKILL.md");
  });

  test("finds only the files that linking would change", async () => {
    const { differences, home, repo } = await setUp(
      "differences",
      { same: "1", changed: "1", missing: "1", linked: "1", ".claude/rules/style.md": "1", ".claude/rules/.gitkeep": "" },
      { same: "1", changed: "2", unrelated: "1", ".claude/rules/style.md": "1", ".claude/rules/mine.md": "1", ".claude/rules/.DS_Store": "1" },
    );
    symlinkSync(join(repo, "home/linked"), join(home, "linked"));
    expect(differences().sort()).toEqual([".claude/rules/mine.md (only here)", "changed"]);
  });
});

test("keeping a file copies it to the repo and links it, without changing it", async () => {
  const { map, home, repo } = await setUp("keep", { config: "repo" }, { config: "mac" });
  const [difference] = map.differences();
  await copyToRepo(difference!);
  expect(map.differences()).toEqual([]);
  await replaceWithLink(difference!);
  expect(readFileSync(join(repo, "home/config"), "utf8")).toBe("mac");
  expect(readFileSync(join(home, "config"), "utf8")).toBe("mac");
  expect(lstatSync(join(home, "config")).isSymbolicLink()).toBe(true);
  expect(existsSync(join(home, "config.macstrap-link"))).toBe(false);
});
