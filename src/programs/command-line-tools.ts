import { ManualStep } from "../core/report.ts";
import { Program } from "../core/program.ts";
import { RepoCheckout } from "../core/repo.ts";
import { run, succeeds } from "../core/shell.ts";

const command = ["mise", "bootstrap", "macos", "command-line-tools"];

/** Apple's git, clang and make. mise installs them without the usual popup. */
class CommandLineTools extends Program {
  readonly source = "Apple Software Update";

  isInstalled() {
    return succeeds([...command, "status", "--missing"]);
  }

  install() {
    return run([...command, "apply", "--yes"]);
  }

  async update() {
    return false; // macOS updates these through Software Update.
  }

  async uninstall(): Promise<void> {
    throw new ManualStep("Homebrew and git need the Command Line Tools, so macstrap won't remove them.");
  }
}

export const commandLineTools = new CommandLineTools("command-line-tools", {
  name: "Xcode Command Line Tools",
  settings: [new RepoCheckout()],
});
