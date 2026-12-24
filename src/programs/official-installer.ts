import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { Program, type ProgramOptions } from "../core/program.ts";
import { capture, home, run, runInstallScript } from "../core/shell.ts";

interface InstallerOptions extends ProgramOptions {
  /** The vendor's documented install script. */
  url: string;
  shell?: "bash" | "sh";
  args?: string[];
  env?: Record<string, string>;
  /** The installed command, relative to the home folder. */
  binary: string;
  /** Arguments that make the program update itself. */
  updateArgs: string[];
  /** Everything to delete on uninstall, relative to the home folder. Settings and history stay. */
  files: string[];
}

const shellConfigs = [".zprofile", ".zshrc", ".zshenv", ".profile", ".bash_profile", ".bashrc", ".config/fish/config.fish"];

/**
 * Undoes edits to shell configs, which some installers make to extend PATH.
 * home/ already covers PATH, and a linked config would carry the edit into the repo.
 */
async function keepShellConfigs(action: () => Promise<void>): Promise<void> {
  const read = async (path: string) => (existsSync(path) ? Bun.file(path).text() : undefined);
  const paths = shellConfigs.map((file) => join(home, file));
  const before = await Promise.all(paths.map(read));
  try {
    await action();
  } finally {
    for (const [index, path] of paths.entries()) {
      const contents = before[index];
      if ((await read(path)) === contents) continue;
      if (contents === undefined) await rm(path);
      else await Bun.write(path, contents);
    }
  }
}

/** A command-line program installed with its vendor's own script. */
export class OfficialInstaller extends Program {
  private readonly binary: string;

  constructor(id: string, private readonly options: InstallerOptions) {
    super(id, options);
    this.binary = join(home, options.binary);
  }

  get source() {
    return this.options.url;
  }

  async isInstalled() {
    return existsSync(this.binary);
  }

  async install() {
    const { url, shell, args, env } = this.options;
    await keepShellConfigs(() => runInstallScript(url, { shell, args, env, unattended: true }));
    if (!(await this.isInstalled())) throw new Error(`The installer finished, but ${this.binary} doesn't exist`);
  }

  async update() {
    const before = await this.version();
    await keepShellConfigs(() => run([this.binary, ...this.options.updateArgs], { unattended: true }));
    return before !== (await this.version());
  }

  async uninstall() {
    for (const file of this.options.files) await rm(join(home, file), { recursive: true, force: true });
  }

  private version() {
    return capture([this.binary, "--version"]);
  }
}
