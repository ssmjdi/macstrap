import { Program, type ProgramOptions } from "../core/program.ts";
import { ManualStep } from "../core/report.ts";
import { capture, run, runInstallScript, succeeds } from "../core/shell.ts";
import { ToolUpdates } from "../settings/tool-updates.ts";

interface InstalledTool {
  version: string;
  requested_version?: string;
  installed: boolean;
}

/** install.sh already installed mise, so this mostly keeps it up to date. */
class Mise extends Program {
  readonly source = "https://mise.run";
  private cached?: Promise<Record<string, InstalledTool[]>>;

  isInstalled() {
    return succeeds(["mise", "--version"]);
  }

  install() {
    return runInstallScript("https://mise.run", { shell: "sh", env: { MISE_INSTALL_HELP: "0" } });
  }

  async update() {
    const before = await capture(["mise", "--version"]);
    await run(["mise", "self-update", "--yes"]);
    return before !== (await capture(["mise", "--version"]));
  }

  async uninstall(): Promise<void> {
    throw new ManualStep("macstrap runs on mise, so it won't remove it. To remove both, run `mise implode`.");
  }

  /** Tools in mise's global config, read once and reused until something changes. */
  tools(): Promise<Record<string, InstalledTool[]>> {
    return (this.cached ??= capture(["mise", "ls", "--global", "--json"]).then((json) => JSON.parse(json || "{}")));
  }

  async change(...args: string[]) {
    await run(["mise", ...args]);
    this.cached = undefined;
  }
}

export const mise = new Mise("mise", { settings: [new ToolUpdates()] });

/** A developer tool from mise. `channel` is what it follows, such as "lts" or "latest". */
export class MiseTool extends Program {
  constructor(id: string, readonly channel: string, { needs = [], ...options }: ProgramOptions = {}) {
    super(id, { ...options, needs: [mise, ...needs] });
  }

  get source() {
    return `mise use --global ${this.id}@${this.channel}`;
  }

  async isInstalled() {
    const tool = await this.current();
    return tool?.installed === true && tool.requested_version === this.channel;
  }

  install() {
    return mise.change("use", "--global", `${this.id}@${this.channel}`);
  }

  async update() {
    const before = (await this.current())?.version;
    await mise.change("upgrade", "--global", "--yes", this.id);
    return before !== (await this.current())?.version;
  }

  uninstall() {
    return mise.change("unuse", "--global", this.id);
  }

  private async current() {
    return (await mise.tools())[this.id]?.[0];
  }
}
