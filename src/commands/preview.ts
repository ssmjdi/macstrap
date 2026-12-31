import { log, note } from "@clack/prompts";
import type { Config } from "../core/config.ts";
import type { Profile } from "../core/profile.ts";
import { LinkMap, tilde } from "../core/linked-files.ts";
import { installedAmong, type Program } from "../core/program.ts";
import { profileFor } from "../profiles.ts";

function table(rows: [string, string][]): string {
  const width = Math.max(...rows.map(([name]) => name.length));
  return rows.map(([name, detail]) => `${name.padEnd(width)}  ${detail}`).join("\n");
}

async function pendingSettings(config: Config, profile: Profile, programs: Program[]) {
  const settings = [...programs.flatMap((program) => program.settings), ...profile.settings];
  const applied = await Promise.all(settings.map((setting) => setting.isApplied(config)));
  return settings.filter((_, index) => !applied[index]);
}

/** Shows what `up` or `sync` would do. It only ever calls methods that read. */
export async function preview(config: Config, command: "up" | "sync"): Promise<void> {
  const profile = profileFor(config);
  const programs = profile.installOrder();
  const installed = await installedAmong(programs);
  if (command === "up") {
    const missing = programs.filter((program) => !installed.has(program));
    if (missing.length) {
      note(table(missing.map((program) => [program.name, program.source])), `Would install (${missing.length})`);
    }
    if (installed.size) {
      note([...installed].map((program) => program.name).join(", "), `Would update if there is a newer version (${installed.size})`);
    }
  }
  const files = (await LinkMap.load()).differences();
  if (files.length) note(files.map(({ target }) => tilde(target)).join("\n"), `Would ask before replacing (${files.length})`);
  const settings = await pendingSettings(config, profile, command === "up" ? programs : [...installed]);
  if (settings.length) note(table(settings.map((setting) => [setting.name, setting.describe(config)])), `Would change (${settings.length})`);
  else log.info("Every setting is already in place.");
}
