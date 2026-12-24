import { loadConfig } from "../core/config.ts";
import { Report } from "../core/report.ts";
import { profileFor } from "../profiles.ts";
import { configure, installedAmong } from "./up.ts";

/** Applies every setting and links the config files, without installing or updating programs. */
export async function sync(): Promise<Report> {
  const config = await loadConfig();
  const profile = profileFor(config);
  const report = new Report();
  await configure(config, profile, [...(await installedAmong(profile.installOrder()))], report);
  return report;
}
