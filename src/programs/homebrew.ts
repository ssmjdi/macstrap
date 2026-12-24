import { existsSync } from "node:fs";
import { join } from "node:path";
import { Program, type ProgramOptions } from "../core/program.ts";
import { ManualStep } from "../core/report.ts";
import { brewPrefix, capture, run, runInstallScript } from "../core/shell.ts";
import { commandLineTools } from "./command-line-tools.ts";

const brew = join(brewPrefix, "bin/brew");
Object.assign(process.env, { HOMEBREW_NO_AUTO_UPDATE: "1", HOMEBREW_NO_ASK: "1", HOMEBREW_NO_ENV_HINTS: "1" });

/** Packages from a tap are named owner/tap/package. */
const shortName = (name: string) => name.split("/").at(-1)!;

type Kind = "formula" | "cask";
interface Snapshot {
  installed: Record<Kind, Set<string>>;
  outdated: Record<Kind, Set<string>>;
}

class Homebrew extends Program {
  readonly source = "https://brew.sh";
  private cached?: Promise<Snapshot>;

  async isInstalled() {
    return existsSync(brew);
  }

  async install() {
    await runInstallScript("https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh", {
      env: { NONINTERACTIVE: "1" },
    });
    this.cached = undefined;
  }

  async update() {
    const before = await capture([brew, "--version"]);
    await run([brew, "update"]);
    this.cached = undefined;
    return before !== (await capture([brew, "--version"]));
  }

  async uninstall(): Promise<void> {
    throw new ManualStep("To remove Homebrew and everything it installed, see https://docs.brew.sh/FAQ.");
  }

  /** What Homebrew has installed, read once and reused until something changes. */
  snapshot(): Promise<Snapshot> {
    return (this.cached ??= this.readSnapshot());
  }

  async change(...args: string[]) {
    await run([brew, ...args]);
    this.cached = undefined;
  }

  private async readSnapshot(): Promise<Snapshot> {
    const names = (list = "") => new Set(list.split("\n").filter(Boolean).map(shortName));
    if (!existsSync(brew)) {
      return { installed: { formula: names(), cask: names() }, outdated: { formula: names(), cask: names() } };
    }
    const [formulae, casks, oldFormulae, oldCasks] = await Promise.all([
      capture([brew, "list", "--formula", "-1"]),
      capture([brew, "list", "--cask", "-1"]),
      capture([brew, "outdated", "--formula", "--quiet"]),
      capture([brew, "outdated", "--cask", "--quiet"]),
    ]);
    return {
      installed: { formula: names(formulae), cask: names(casks) },
      outdated: { formula: names(oldFormulae), cask: names(oldCasks) },
    };
  }
}

export const homebrew = new Homebrew("homebrew", { name: "Homebrew", needs: [commandLineTools] });

abstract class BrewPackage extends Program {
  protected abstract readonly kind: Kind;
  protected readonly installFlags: string[] = [];

  constructor(private readonly packageName: string, { needs = [], ...options }: ProgramOptions = {}) {
    super(shortName(packageName), { ...options, needs: [homebrew, ...needs] });
  }

  get source() {
    return `brew install --${this.kind} ${this.packageName}`;
  }

  async isInstalled() {
    return (await homebrew.snapshot()).installed[this.kind].has(this.id);
  }

  install() {
    return homebrew.change("install", `--${this.kind}`, ...this.installFlags, this.packageName);
  }

  async update() {
    if (!(await homebrew.snapshot()).outdated[this.kind].has(this.id)) return false;
    await homebrew.change("upgrade", `--${this.kind}`, this.packageName);
    return true;
  }

  uninstall() {
    return homebrew.change("uninstall", `--${this.kind}`, this.packageName);
  }
}

/** A command-line program from Homebrew. */
export class BrewFormula extends BrewPackage {
  protected readonly kind = "formula";
}

/** A Mac app from Homebrew. Takes over an app that is already in /Applications instead of failing. */
export class BrewCask extends BrewPackage {
  protected readonly kind = "cask";
  protected override readonly installFlags = ["--adopt"];

  override async appPath() {
    const path = `/Applications/${this.name}.app`;
    return existsSync(path) ? path : undefined;
  }
}
