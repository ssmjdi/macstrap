import { log } from "@clack/prompts";
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import { copyToRepo, filesIn, isLinked, LinkMap, replaceWithLink, tilde } from "../core/linked-files.ts";
import { Report } from "../core/report.ts";
import { home } from "../core/shell.ts";
import { LinkedConfigs } from "../settings/linked-configs.ts";

/** Copies a config file into the repo, over the repo's version if it has one, and leaves a link in its place. */
export async function add(file: string | undefined, { dryRun }: { dryRun: boolean }): Promise<Report> {
  if (!file) throw new Error("Name a config file, such as `macstrap add ~/.config/zed/settings.json`.");
  const path = resolve(process.env.MACSTRAP_CWD ?? process.cwd(), file);
  if (!existsSync(path)) throw new Error(`${path} doesn't exist`);
  if (relative(home, path).startsWith("..") || path === home) throw new Error("macstrap can only link files inside your home folder");

  const report = new Report();
  const map = await LinkMap.load();
  const links = filesIn(path).map((target) => ({ target, source: map.sourceOf(target) })).filter((link) => !isLinked(link));
  if (!links.length) log.info(`${tilde(path)} is already linked to the repo.`);
  if (dryRun) {
    for (const { target, source } of links) {
      log.info(`Would copy ${tilde(target)} to ${tilde(source)}${existsSync(source) ? ", over the version there" : ""}, and link it back.`);
    }
    return report;
  }
  for (const link of links) {
    await report.step(tilde(link.target), async () => {
      await copyToRepo(link);
      if (!map.isWholeFolder(path)) await replaceWithLink(link);
      return "changed";
    });
  }
  if (links.length && map.isWholeFolder(path)) await new LinkedConfigs().linkFolder(path);
  if (links.length) log.info("Commit and push it to bring it to your other Macs. Check it for anything private first.");
  return report;
}
