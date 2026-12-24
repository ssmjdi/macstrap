import { repoDir } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { run, succeeds } from "../core/shell.ts";

const command = ["mise", "-C", repoDir, "bootstrap", "macos", "launchd-agents"];

/** The weekly background job that upgrades mise tools. Its schedule is in mise.toml. */
export class ToolUpdates extends Setting {
  readonly name = "Scheduled tool updates";

  describe() {
    return "upgrade mise tools every Monday";
  }

  isApplied() {
    return succeeds([...command, "status", "--missing"]);
  }

  async apply() {
    await run(["mise", "trust", "--quiet", `${repoDir}/mise.toml`]);
    await run([...command, "apply", "--yes"]);
  }
}
