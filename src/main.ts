import { intro, log, note, outro } from "@clack/prompts";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { add } from "./commands/add.ts";
import { diff } from "./commands/diff.ts";
import { permissions } from "./commands/permissions.ts";
import { preview } from "./commands/preview.ts";
import { setup } from "./commands/setup.ts";
import { status } from "./commands/status.ts";
import { sync } from "./commands/sync.ts";
import { uninstall } from "./commands/uninstall.ts";
import { up } from "./commands/up.ts";
import { isSetUp, loadConfig, repoDir } from "./core/config.ts";
import type { Report } from "./core/report.ts";
import { latestLog, record, recordError, startLog } from "./core/log.ts";
import { pullRepo, revision } from "./core/repo.ts";
import { capture } from "./core/shell.ts";

const help = `Usage: macstrap [command]

  up               Install what's missing, update the rest, and apply settings (default)
  sync             Only apply settings and link config files
  diff             Show how this Mac's config files and settings differ from the repo's
  status           Show what is and isn't in place
  permissions      Go through the permissions and other steps that only you can do
  setup            Answer the setup questions again
  add <file>       Copy a config file into the repo and link it back
  uninstall <id>   Remove a program and keep it off this Mac

Options:
  -n, --dry-run    Show what would change, without changing anything
  -y, --yes        Don't ask for confirmation, even to replace a config file (it's backed up)
  -h, --help       Show this help`;

/** Pulls the repo, then starts again if that changed macstrap itself. */
async function useLatest(): Promise<void> {
  if (process.env.MACSTRAP_PULLED || !(await pullRepo())) return;
  log.info("Pulled a newer macstrap. Restarting.");
  const child = Bun.spawn([join(repoDir, "bin/macstrap"), ...process.argv.slice(2)], {
    env: { ...process.env, MACSTRAP_PULLED: "1" },
    stdio: ["inherit", "inherit", "inherit"],
  });
  process.exit(await child.exited);
}

function finish(report: Report, dryRun = false): void {
  if (dryRun) return outro("Nothing was changed.");
  if (report.needsLogout.length) report.manualSteps.push(`Log out and back in to finish: ${report.needsLogout.join(", ")}.`);
  record([report.summary(), ...report.manualSteps.map((step) => `left for you: ${step}`)].join("\n"));
  if (report.manualSteps.length) note(report.manualSteps.map((step) => `• ${step}`).join("\n\n"), "Left for you");
  if (report.failures.length) {
    outro(`Done with problems: ${report.summary()}. Run macstrap again to retry. Log: ${latestLog}`);
    process.exitCode = 1;
  } else {
    outro(`Done: ${report.summary()}.`);
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", short: "n", default: false },
      yes: { type: "boolean", short: "y", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  const { yes, "dry-run": dryRun } = values;
  const [command = "up", argument] = positionals;
  if (values.help || command === "help") return console.log(help);

  startLog();
  const [version, macos, model] = await Promise.all([
    revision(),
    capture(["sw_vers", "-productVersion"]),
    capture(["sysctl", "-n", "hw.model"]),
  ]);
  record(`revision ${version}, macOS ${macos}, ${model}, bun ${Bun.version}, from ${repoDir}`);

  intro(dryRun ? "macstrap (dry run)" : "macstrap");
  if (dryRun && (command === "up" || command === "sync")) {
    if (!isSetUp()) log.info("This Mac hasn't been set up, so this uses the defaults in macstrap.toml.");
    await preview(await loadConfig(), command);
    return outro("Nothing was changed.");
  }
  switch (command) {
    case "up":
      await useLatest();
      return finish(await up({ yes }));
    case "sync":
      await useLatest();
      return finish(await sync({ yes }));
    case "permissions":
      return finish(await permissions());
    case "diff":
      await diff();
      return outro("Nothing was changed.");
    case "status":
      await status();
      return outro("Nothing was changed.");
    case "setup":
      await setup({ dryRun });
      return outro(dryRun ? "Nothing was changed." : "Saved. Run `macstrap` to apply it.");
    case "add":
      return finish(await add(argument, { dryRun }), dryRun);
    case "uninstall":
      return finish(await uninstall(argument, { yes, dryRun }), dryRun);
    default:
      throw new Error(`Unknown command "${command}".\n\n${help}`);
  }
}

main().catch((error) => {
  recordError("stopped", error);
  log.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}).then(() => process.exit());
