import { chmod, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { repoDir } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { home, run, succeeds } from "../core/shell.ts";

const dot = ["mise", "-C", repoDir, "dot"];

/**
 * Links every file under home/ into the home folder.
 * mise does the linking, and keeps a backup of any file it replaces.
 */
export class LinkedConfigs extends Setting {
  readonly name = "Config files";

  describe() {
    return `link everything in ${join(repoDir, "home")} into your home folder`;
  }

  async isApplied() {
    return (await this.isTrusted()) && (await succeeds([...dot, "status", "--missing"]));
  }

  async apply() {
    await mkdir(join(home, ".ssh"), { recursive: true });
    await chmod(join(home, ".ssh"), 0o700);
    await run(["mise", "trust", "--quiet", join(repoDir, "mise.toml")]);
    await run([...dot, "apply", "--yes", "--force"]);
  }

  /** mise ignores the repo's mise.toml until it is trusted. */
  private isTrusted() {
    return succeeds(["mise", "-C", repoDir, "config", "get", "--file", join(repoDir, "mise.toml"), "dotfile_groups.home.root"]);
  }
}
