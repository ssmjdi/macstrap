import { log } from "@clack/prompts";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { repoDir } from "./config.ts";
import { Setting } from "./setting.ts";
import { capture, run } from "./shell.ts";

const git = (...args: string[]) => ["git", "-C", repoDir, ...args];
const isCheckout = () => existsSync(join(repoDir, ".git"));
const originFile = join(repoDir, ".repo"); // Written by install.sh.

/**
 * install.sh downloads macstrap as an archive, because a new Mac has no git.
 * This turns that folder into a real checkout, so config changes can be committed and pulled.
 */
export class RepoCheckout extends Setting {
  readonly name = "macstrap git checkout";

  describe() {
    return `connect ${repoDir} to GitHub`;
  }

  async isApplied() {
    return isCheckout() || !existsSync(originFile);
  }

  async apply() {
    const repo = (await Bun.file(originFile).text()).trim();
    await run(git("init", "--quiet", "--initial-branch=main"));
    await run(git("remote", "add", "origin", `https://github.com/${repo}.git`));
    await run(git("fetch", "--quiet", "origin", "main"));
    await run(git("reset", "--quiet", "origin/main")); // Keeps the files as they are.
    await run(git("branch", "--quiet", "--set-upstream-to=origin/main"));
  }
}

/** Which macstrap this is, for the log. */
export async function revision(): Promise<string> {
  return (isCheckout() && (await capture(git("describe", "--always", "--dirty")))) || "not a git checkout";
}

/** Pulls the latest macstrap if that can't lose or conflict with local work. Returns whether anything changed. */
export async function pullRepo(): Promise<boolean> {
  if (!isCheckout() || !(await capture(git("rev-parse", "@{upstream}")))) return false;
  if (await capture(git("status", "--porcelain", "--untracked-files=no"))) {
    log.info(`Didn't pull macstrap: ${repoDir} has uncommitted changes.`);
    return false;
  }
  const before = await capture(git("rev-parse", "HEAD"));
  if ((await capture(git("pull", "--quiet", "--ff-only"))) === undefined) {
    log.warn("Couldn't pull macstrap: you're offline, or this Mac has commits that aren't pushed. Using the local copy.");
    return false;
  }
  return before !== (await capture(git("rev-parse", "HEAD")));
}
