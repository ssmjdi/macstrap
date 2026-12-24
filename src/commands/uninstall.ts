import { cancel, confirm, isCancel, log } from "@clack/prompts";
import { loadConfig, saveLocal } from "../core/config.ts";
import { ProgramAddon } from "../core/program.ts";
import { Report } from "../core/report.ts";
import { profileFor } from "../profiles.ts";
import { installedAmong } from "./up.ts";

/** Removes a program, and excludes it on this Mac so that `macstrap up` doesn't bring it back. */
export async function uninstall(id: string | undefined, { yes, dryRun }: { yes: boolean; dryRun: boolean }): Promise<Report> {
  if (!id) throw new Error("Name a program, such as `macstrap uninstall vlc`. `macstrap status` lists the ids.");
  const config = await loadConfig();
  const programs = profileFor(config).installOrder();
  const program = programs.find((candidate) => candidate.id === id);
  if (!program) throw new Error(`"${id}" isn't in this Mac's profile. \`macstrap status\` lists the ids.`);

  const installed = await installedAmong(programs.filter((candidate) => candidate.needs.includes(program)));
  const addons = [...installed].filter((candidate) => candidate instanceof ProgramAddon);
  const dependents = installed.difference(new Set(addons));
  if (dependents.size) throw new Error(`These need ${program.name}: ${[...dependents].map((dependent) => dependent.name).join(", ")}`);

  const names = [program, ...addons].map(({ name }) => name).join(" and ");
  const report = new Report();
  if (dryRun) {
    log.info(`Would uninstall ${names}, and add "${id}" to programs.exclude in macstrap.local.toml.`);
    return report;
  }
  const proceed = yes || (await confirm({ message: `Uninstall ${names}?`, initialValue: false }));
  if (isCancel(proceed) || !proceed) {
    cancel("Stopped. Nothing was removed.");
    process.exit(130);
  }
  await report.step(program.name, async () => {
    for (const addon of addons) await addon.uninstall();
    if (await program.isInstalled()) await program.uninstall();
    for (const setting of program.settings) await setting.remove();
    await saveLocal({ programs: { exclude: [...new Set([...config.programs.exclude, id])] } });
    return "removed";
  });
  return report;
}
