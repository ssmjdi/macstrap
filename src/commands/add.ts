import { log } from "@clack/prompts";
import { existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { repoDir } from "../core/config.ts";
import { Report } from "../core/report.ts";
import { home, run } from "../core/shell.ts";

/** Moves a config file into home/ in the repo, and leaves a link in its place. */
export async function add(file: string | undefined, { dryRun }: { dryRun: boolean }): Promise<Report> {
  if (!file) throw new Error("Name a config file, such as `macstrap add ~/.config/zed/settings.json`.");
  const path = resolve(process.env.MACSTRAP_CWD ?? process.cwd(), file);
  if (!existsSync(path)) throw new Error(`${path} doesn't exist`);
  if (relative(home, path).startsWith("..")) throw new Error("macstrap can only link files inside your home folder");
  const report = new Report();
  if (dryRun) {
    log.info(`Would move ${path} to ${join(repoDir, "home", relative(home, path))}, and leave a link in its place.`);
    return report;
  }
  await report.step(relative(home, path), async () => {
    await run(["mise", "-C", repoDir, "dot", "add", "--yes", path]);
    return "changed";
  });
  return report;
}
