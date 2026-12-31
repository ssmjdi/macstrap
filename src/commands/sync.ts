import { loadConfig } from "../core/config.ts";
import { installedAmong } from "../core/program.ts";
import { Report } from "../core/report.ts";
import { profileFor } from "../profiles.ts";
import { review } from "./review.ts";
import { configure } from "./up.ts";

/** Applies every setting and links the config files, without installing or updating programs. */
export async function sync({ yes }: { yes: boolean }): Promise<Report> {
  const config = await loadConfig();
  const profile = profileFor(config);
  const programs = [...(await installedAmong(profile.installOrder()))];
  const report = new Report();
  const keep = await review(config, [...programs.flatMap((program) => program.settings), ...profile.settings], report, { yes });
  await configure(config, profile, programs, report, keep);
  return report;
}
