import { cancel, confirm, isCancel, log, note } from "@clack/prompts";
import { userInfo } from "node:os";
import { isSetUp, loadConfig, type Config } from "../core/config.ts";
import type { Profile } from "../core/profile.ts";
import { installedAmong, type Program } from "../core/program.ts";
import { Report } from "../core/report.ts";
import type { Setting } from "../core/setting.ts";
import { unlockSudo } from "../core/sudo.ts";
import { profileFor } from "../profiles.ts";
import { LinkedConfigs } from "../settings/linked-configs.ts";
import { finishByHand } from "./permissions.ts";
import { review } from "./review.ts";
import { setup } from "./setup.ts";

const names = (programs: Program[]) => programs.map((program) => program.name).join(", ");

/** Installs what's missing, updates what isn't, then applies every setting. */
export async function up({ yes }: { yes: boolean }): Promise<Report> {
  const isFirstRun = !isSetUp();
  if (isFirstRun && !yes) await setup();
  const config = await loadConfig();
  const account = userInfo().username;
  if (account !== config.user.username) log.warn(`This account is ${account}, but the config expects ${config.user.username}.`);

  const profile = profileFor(config);
  const programs = profile.installOrder();
  const installed = await installedAmong(programs);
  const missing = programs.filter((program) => !installed.has(program));

  const report = new Report();
  if (missing.length) {
    note(names(missing), `To install (${missing.length})`);
    const proceed = yes || (await confirm({ message: `Install these, and update the ${installed.size} already here?` }));
    if (isCancel(proceed) || !proceed) {
      cancel("Stopped before installing or changing anything.");
      process.exit(130);
    }
  }
  // Asked before the long part. A first run only asks about files, because no setting is in place yet.
  const inUse = [...[...installed].flatMap((program) => program.settings), ...profile.settings];
  const keep = await review(config, inUse.filter((setting) => !isFirstRun || setting instanceof LinkedConfigs), report, { yes });
  if (missing.length) await unlockSudo();

  for (const { checkpoints } of programs) await checkpoints.first?.reach(report, { unattended: yes });

  const unavailable = new Set<Program>();
  for (const program of programs) {
    const broken = program.needs.find((need) => unavailable.has(need));
    if (broken) {
      report.skip(program.name, `${broken.name} failed`);
      unavailable.add(program);
      continue;
    }
    const isUpdate = installed.has(program);
    const { before, after } = program.checkpoints;
    if (before && !isUpdate && !(await before.reach(report, { unattended: yes }))) {
      report.skip(program.name, `you skipped "${before.name}"`);
      unavailable.add(program);
      continue;
    }
    const succeeded = await report.step(program.name, async () => {
      if (isUpdate) return (await program.update()) ? "updated" : "unchanged";
      log.step(`Installing ${program.name}`);
      await program.install();
      return "installed";
    });
    // A failed update leaves the old version working, so only a failed install blocks others.
    if (!succeeded && !isUpdate) unavailable.add(program);
    else await after?.reach(report, { unattended: yes });
  }

  const available = programs.filter((program) => !unavailable.has(program));
  await configure(config, profile, available, report, keep);
  const unfinished = available.filter((program) => !installed.has(program) || program.checkpoints.last?.canTellWhenDone);
  await finishByHand(unfinished, report, yes);
  return report;
}

/** Applies the settings of `programs` and the profile, except those in `keep`. Asks for a password only if one of them needs it. */
export async function configure(config: Config, profile: Profile, programs: Program[], report: Report, keep: Set<Setting>): Promise<void> {
  const settings = [...programs.flatMap((program) => program.settings), ...profile.settings].filter((setting) => !keep.has(setting));
  const adminSettings = settings.filter((setting) => setting.admin);
  const applied = await Promise.all(adminSettings.map((setting) => setting.isApplied(config)));
  if (applied.includes(false)) await unlockSudo();
  for (const setting of settings) await report.apply(setting, config);
}
