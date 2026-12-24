import { cancel, confirm, isCancel, note, select, text } from "@clack/prompts";
import { isValidHostname, loadConfig, renderLocal, saveLocal } from "../core/config.ts";
import { profiles } from "../profiles.ts";
import { currentHostname } from "../settings/hostname.ts";

async function ask<T>(question: Promise<T | symbol>): Promise<T> {
  const answer = await question;
  if (isCancel(answer)) {
    cancel("Stopped. Nothing was changed.");
    process.exit(130);
  }
  return answer as T;
}

/** Asks what differs between Macs, and saves the answers in macstrap.local.toml. */
export async function setup({ dryRun = false } = {}): Promise<void> {
  const { profile, machine } = await loadConfig();
  const hostname = await ask(
    text({
      message: "What should this Mac be called?",
      initialValue: machine.hostname ?? (await currentHostname()) ?? "",
      validate: (value) => (isValidHostname(value ?? "") ? undefined : "Use only letters, digits and hyphens."),
    }),
  );
  const macos = await ask(
    select({
      message: "How should macOS look?",
      initialValue: machine.macos,
      options: [
        { value: "default" as const, label: "Default", hint: "leave animations and Liquid Glass as they are" },
        { value: "performance" as const, label: "Performance", hint: "cut animations, transparency and Liquid Glass" },
      ],
    }),
  );
  const appStore = await ask(
    confirm({
      message: "Install Xcode and the other App Store apps? You need to be signed in to the App Store.",
      initialValue: machine.app_store,
    }),
  );
  const trustNotarized = await ask(
    confirm({
      message: "Open new Homebrew apps without macOS asking if you're sure? Only for apps that Apple has notarized.",
      initialValue: machine.first_open === "trust-notarized",
    }),
  );
  const chosenProfile =
    profiles.length === 1
      ? profile
      : await ask(select({ message: "Which profile?", initialValue: profile, options: profiles.map(({ name }) => ({ value: name, label: name })) }));

  const answers = {
    profile: chosenProfile,
    machine: { hostname, macos, app_store: appStore, first_open: trustNotarized ? "trust-notarized" : "ask" },
  };
  if (dryRun) note((await renderLocal(answers)).trim(), "Would write to macstrap.local.toml");
  else await saveLocal(answers);
}
