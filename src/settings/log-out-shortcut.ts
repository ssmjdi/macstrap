import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";
import { readPlist } from "./preferences.ts";

const f19 = "\uF716"; // No Mac laptop has this key.
const domain = "NSGlobalDomain";
const key = "NSUserKeyEquivalents";

/**
 * Moves "Log Out" from Shift-Command-Q to a shortcut you can't hit by accident.
 * The Apple menu has two such items: one asks first and ends in an ellipsis, and Option turns it into one that doesn't.
 */
export class LogOutShortcut extends Setting {
  readonly name = "Log Out shortcut";
  override readonly needsLogout = true;

  describe() {
    return "Control-Shift-Command-F19 instead of Shift-Command-Q";
  }

  async isApplied() {
    const current = JSON.parse((await readPlist(domain, key, "json")) ?? "{}");
    return Object.entries(await this.shortcuts()).every(([title, shortcut]) => current[title] === shortcut);
  }

  async apply() {
    for (const [title, shortcut] of Object.entries(await this.shortcuts())) {
      await run(["defaults", "write", domain, key, "-dict-add", title, "-string", shortcut]);
    }
  }

  /** In these, ^ is Control, ~ is Option, $ is Shift and @ is Command. */
  private async shortcuts(): Promise<Record<string, string>> {
    const fullName = await capture(["id", "-F"]);
    if (!fullName) throw new Error("Couldn't read this account's full name");
    return { [`Log Out ${fullName}…`]: `@^$${f19}`, [`Log Out ${fullName}`]: `@~^$${f19}` };
  }
}
