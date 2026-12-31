import { log, note } from "@clack/prompts";
import { type Config, loadConfig, repoDir } from "../core/config.ts";
import { installedAmong } from "../core/program.ts";
import { type FileDifference, LinkMap, tilde } from "../core/linked-files.ts";
import type { Setting } from "../core/setting.ts";
import { capture } from "../core/shell.ts";
import { profileFor } from "../profiles.ts";
import { LinkedConfigs } from "../settings/linked-configs.ts";

/** How this Mac's version of a file differs from the repo's, line by line. */
export function fileDiff({ target, source, inRepo }: FileDifference): string {
  const colour = process.stdout.isTTY ? ["--color=always"] : [];
  const command = ["diff", "-u", ...colour, "-L", "in the repo", "-L", "on this Mac", inRepo ? source : "/dev/null", target];
  return Bun.spawnSync(command).stdout.toString().trimEnd();
}

/** The values of a setting that aren't what macstrap sets, one per line. */
export async function describeDifferences(setting: Setting, config: Config): Promise<string> {
  const values = await setting.differences(config);
  if (!values?.length) return `${setting.name}\n  macstrap's: ${setting.describe(config)}`;
  const lines = values.map(({ name, here, wanted }) => `  ${name}: ${here ?? "not set"} here, ${wanted} in macstrap`);
  return [setting.name, ...lines].join("\n");
}

/** Shows where this Mac and the repo differ. Changes nothing. */
export async function diff(): Promise<void> {
  const config = await loadConfig();
  const profile = profileFor(config);
  const installed = await installedAmong(profile.installOrder());

  const files = (await LinkMap.load()).differences();
  for (const file of files) note(fileDiff(file), tilde(file.target), { format: (line) => line });
  if (files.length) log.info("To keep this Mac's version of a file, run `macstrap add <file>`. `macstrap sync` asks about each one.");

  const settings = [...[...installed].flatMap((program) => program.settings), ...profile.settings].filter((s) => !(s instanceof LinkedConfigs));
  const applied = await Promise.all(settings.map((setting) => setting.isApplied(config)));
  const changed = await Promise.all(settings.filter((_, index) => !applied[index]).map((setting) => describeDifferences(setting, config)));
  if (changed.length) {
    note(changed.join("\n\n"), `Settings that differ (${changed.length})`);
    log.info("To keep one of these, change it in src/app-settings.ts, src/macos.ts or macstrap.toml.");
  }

  const uncommitted = await capture(["git", "-C", repoDir, "ls-files", "--modified", "--others", "--exclude-standard", "home", "macstrap.toml"]);
  if (uncommitted) note(uncommitted, "Changed on this Mac, but not committed");
  if (!files.length && !changed.length) log.success("This Mac matches the repo.");
}
