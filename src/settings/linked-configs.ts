import { chmod, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { repoDir } from "../core/config.ts";
import { type Difference, Setting } from "../core/setting.ts";
import { LinkMap, tilde } from "../core/linked-files.ts";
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

  override async differences(): Promise<Difference[]> {
    const files = (await LinkMap.load()).differences();
    return files.map(({ target, inRepo }) => ({ name: tilde(target), here: "different", wanted: inRepo ? "the repo's version" : "not in the repo" }));
  }

  async apply() {
    await mkdir(join(home, ".ssh"), { recursive: true });
    await chmod(join(home, ".ssh"), 0o700);
    await this.trust();
    await run([...dot, "apply", "--yes", "--force"]);
  }

  /** Links one of the folders that mise.toml lists as a whole. */
  async linkFolder(path: string) {
    await this.trust();
    await run([...dot, "apply", "--yes", "--force", path]);
  }

  /** mise ignores the repo's mise.toml until it is trusted. */
  private trust() {
    return run(["mise", "trust", "--quiet", join(repoDir, "mise.toml")]);
  }

  private isTrusted() {
    return succeeds(["mise", "-C", repoDir, "config", "get", "--file", join(repoDir, "mise.toml"), "dotfile_groups.home.root"]);
  }
}
