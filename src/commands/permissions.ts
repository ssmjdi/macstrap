import { loadConfig } from "../core/config.ts";
import { permissionCheckpoints } from "../core/permission.ts";
import type { Program } from "../core/program.ts";
import { Report } from "../core/report.ts";
import { profileFor } from "../profiles.ts";
import { installedAmong } from "./up.ts";

/** Goes through what only you can do for `programs`, one page at a time. */
export async function finishByHand(programs: Program[], report: Report, unattended: boolean): Promise<void> {
  const last = programs.flatMap((program) => program.checkpoints.last ?? []);
  for (const checkpoint of [...permissionCheckpoints(programs), ...last]) await checkpoint.reach(report, { unattended });
}

export async function permissions(): Promise<Report> {
  const report = new Report();
  await finishByHand([...(await installedAmong(profileFor(await loadConfig()).installOrder()))], report, false);
  return report;
}
