import { cancel, isCancel, log, multiselect, note, select } from "@clack/prompts";
import type { Config } from "../core/config.ts";
import { copyToRepo, type FileDifference, LinkMap, tilde } from "../core/linked-files.ts";
import { record } from "../core/log.ts";
import type { Report } from "../core/report.ts";
import type { Setting } from "../core/setting.ts";
import { LinkedConfigs } from "../settings/linked-configs.ts";
import { describeDifferences, fileDiff } from "./diff.ts";

async function ask<T>(question: Promise<T | symbol>): Promise<T> {
  const answer = await question;
  if (isCancel(answer)) {
    cancel("Stopped before replacing anything.");
    process.exit(130);
  }
  return answer as T;
}

/** Returns false if you want to decide later. */
async function reviewFile(file: FileDifference): Promise<boolean> {
  const name = tilde(file.target);
  for (;;) {
    const answer = await ask(
      select({
        message: file.inRepo ? `${name} isn't the same as the repo's.` : `${name} isn't in the repo, and its folder is about to be linked.`,
        options: [
          { value: "mac", label: "Keep this Mac's version", hint: "copies it into the repo" },
          { value: "repo", label: file.inRepo ? "Use the repo's version" : "Leave it out", hint: "yours is kept as a backup" },
          { value: "show", label: "Show me the difference" },
          { value: "later", label: "Decide later", hint: "no config files are linked until you do" },
        ],
      }),
    );
    if (answer === "show") {
      note(fileDiff(file), name, { format: (line) => line });
      continue;
    }
    record(`${name}: ${answer === "mac" ? "kept this Mac's version" : answer === "repo" ? "using the repo's version" : "left for later"}`);
    if (answer === "mac") await copyToRepo(file);
    return answer !== "later";
  }
}

/** Whether applying a setting would replace something, rather than set what has never been set. */
async function replacesSomething(setting: Setting, config: Config): Promise<boolean> {
  if (await setting.isApplied(config)) return false;
  const differences = await setting.differences(config);
  return !differences?.length || differences.some(({ here }) => here !== undefined);
}

/**
 * Asks before replacing config files or settings that were changed on this Mac. Returns the ones to leave alone.
 * With --yes it asks nothing, and replaces them. Without a terminal to ask in, it leaves them alone.
 */
export async function review(config: Config, settings: Setting[], report: Report, { yes }: { yes: boolean }): Promise<Set<Setting>> {
  const linkedConfigs = settings.find((setting) => setting instanceof LinkedConfigs);
  const files = linkedConfigs ? (await LinkMap.load()).differences() : [];
  const others = settings.filter((setting) => setting !== linkedConfigs);
  const replaced = await Promise.all(others.map((setting) => replacesSomething(setting, config)));
  const changed = others.filter((_, index) => replaced[index]);
  if (yes || (!files.length && !changed.length)) return new Set();

  const keep = new Set<Setting>();
  const unattended = !process.stdin.isTTY;
  for (const file of files) {
    if (!unattended && (await reviewFile(file))) continue;
    keep.add(linkedConfigs!);
    report.manualSteps.push(`Config files: none were linked, because ${tilde(file.target)} isn't the same as the repo's. \`macstrap diff\` shows how.`);
    break;
  }
  if (changed.length) {
    let apply: Setting[] = [];
    if (!unattended) {
      note((await Promise.all(changed.map((setting) => describeDifferences(setting, config)))).join("\n\n"), "Changed on this Mac");
      apply = await ask<Setting[]>(
        multiselect({
          message: "Which of these should macstrap set again? The rest stay as they are here.",
          options: changed.map((setting) => ({ value: setting, label: setting.name })),
          initialValues: changed,
          required: false,
        }),
      );
    }
    const kept = changed.filter((setting) => !apply.includes(setting));
    for (const setting of kept) keep.add(setting);
    if (kept.length) log.info(`Left as they are on this Mac: ${kept.map(({ name }) => name).join(", ")}.`);
    if (kept.length) record(`left as they are: ${kept.map(({ name }) => name).join(", ")}`);
  }
  return keep;
}
