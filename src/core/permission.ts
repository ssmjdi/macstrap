import { Checkpoint } from "./checkpoint.ts";
import type { Program } from "./program.ts";

/**
 * A macOS permission. Only a person can grant one: macOS has no command for it, and only a company's device management
 * can grant some in advance. So macstrap opens the right page and lists the apps to turn on.
 */
export class Permission {
  constructor(readonly name: string, private readonly page: string) {}

  checkpoint(programs: Program[]): Checkpoint {
    return new Checkpoint(`Permission: ${this.name}`, {
      steps: [
        `Turn on: ${programs.map((program) => program.name).join(", ")}`,
        "If one isn't listed, add it with the + button from Applications",
      ],
      opens: [`x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?${this.page}`],
    });
  }
}

export const accessibility = new Permission(
  "Accessibility (macOS 27.3 calls it System & App Protection Override)",
  "Privacy_Accessibility",
);
export const screenRecording = new Permission("Screen Recording", "Privacy_ScreenCapture");

/** One page per permission, however many apps need it. */
export function permissionCheckpoints(programs: Program[]): Checkpoint[] {
  return [accessibility, screenRecording].flatMap((permission) => {
    const needing = programs.filter((program) => program.permissions.includes(permission));
    return needing.length ? [permission.checkpoint(needing)] : [];
  });
}
