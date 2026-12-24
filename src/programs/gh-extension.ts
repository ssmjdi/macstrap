import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { type Program, ProgramAddon, type ProgramOptions } from "../core/program.ts";
import { ManualStep } from "../core/report.ts";
import { capture, home, run, succeeds } from "../core/shell.ts";

/** An extension of the GitHub CLI. `repo` is its owner/name on GitHub. */
export class GhExtension extends ProgramAddon {
  private readonly folder: string;

  constructor(host: Program, private readonly repo: string, options?: ProgramOptions) {
    const name = repo.split("/")[1]!;
    super(host, name, options);
    this.folder = join(home, ".local/share/gh/extensions", name);
  }

  get source() {
    return `gh extension install ${this.repo}`;
  }

  async isInstalled() {
    return existsSync(this.folder);
  }

  install() {
    return run(["gh", "extension", "install", this.repo]);
  }

  async update() {
    if (!(await succeeds(["gh", "auth", "status"]))) {
      throw new ManualStep(`GitHub CLI: run \`gh auth login\`. ${this.name} can't update until you're signed in.`);
    }
    const before = await this.version();
    await run(["gh", "extension", "upgrade", this.id.replace(/^gh-/, "")]);
    return before !== (await this.version());
  }

  /** `gh extension remove` does the same, but only when signed in. */
  uninstall() {
    return rm(this.folder, { recursive: true });
  }

  private version() {
    return capture(["cat", join(this.folder, "manifest.yml")]);
  }
}
