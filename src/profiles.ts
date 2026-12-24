import {
  appleDeveloperApps, apps, codingAgents, commandLine, developerTools, fonts, onePassword, onePasswordCli,
} from "./catalog.ts";
import type { Config } from "./core/config.ts";
import { Profile } from "./core/profile.ts";
import { macSettings } from "./macos.ts";
import { AppStoreApp } from "./programs/app-store.ts";
import { FirstOpenWarnings } from "./settings/first-open-warnings.ts";
import { SshAgent } from "./settings/git.ts";
import { Hostname } from "./settings/hostname.ts";
import { LinkedConfigs } from "./settings/linked-configs.ts";
import { LoginShell } from "./settings/login-shell.ts";
import { MacPerformance } from "./settings/mac-performance.ts";

const defaultProfile = new Profile("default", {
  // 1Password goes first, because the run waits for you to sign in to it. Apple's apps go last, because Xcode is so large.
  programs: [
    onePassword, onePasswordCli, ...developerTools, ...commandLine, ...fonts, ...codingAgents, ...apps, ...appleDeveloperApps,
  ],
  settings: [new Hostname(), new LinkedConfigs(), new SshAgent(), new LoginShell(), new FirstOpenWarnings(), ...macSettings, new MacPerformance()],
});

/**
 * Add a profile by extending another one, then list it here:
 *
 *   const workLight = defaultProfile.extend("work-light", { exclude: [blender, androidStudio, xcode] });
 */
export const profiles = [defaultProfile];

/** The profile this Mac uses, without the programs its config leaves out. */
export function profileFor({ profile: name, machine, programs }: Config): Profile {
  const profile = profiles.find((candidate) => candidate.name === name);
  if (!profile) throw new Error(`There is no profile called "${name}". Choose from: ${profiles.map((p) => p.name).join(", ")}`);

  const known = new Map(profiles.flatMap((candidate) => candidate.installOrder()).map((program) => [program.id, program]));
  const exclude = programs.exclude.map((id) => {
    const program = known.get(id);
    if (!program) throw new Error(`programs.exclude contains "${id}", which isn't a program. Run \`macstrap status\` to see the ids.`);
    return program;
  });
  if (!machine.app_store) exclude.push(...profile.programs.filter((program) => program instanceof AppStoreApp));
  return profile.extend(name, { exclude });
}
