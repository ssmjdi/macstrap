import { repoDir } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";

/** Scans each commit to this repo for passwords and tokens, as lefthook.yml says. Git doesn't copy hooks, so each Mac turns it on. */
export class SecretScan extends Setting {
  readonly name = "Secret scan";

  describe() {
    return "check each commit to macstrap for passwords and tokens";
  }

  async isApplied() {
    const hook = await capture(["git", "-C", repoDir, "rev-parse", "--path-format=absolute", "--git-path", "hooks/pre-commit"]);
    if (!hook) return true; // Not a git checkout yet.
    const file = Bun.file(hook);
    return (await file.exists()) && (await file.text()).includes("lefthook");
  }

  apply() {
    return run(["sh", "-c", 'cd "$1" && lefthook install', "sh", repoDir]);
  }
}
