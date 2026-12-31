import type { Config } from "./config.ts";
import type { Outcome } from "./report.ts";

/** One value that isn't what macstrap sets. */
export interface Difference {
  name: string;
  /** What this Mac has. Left out if it has nothing. */
  here?: string;
  wanted: string;
}

/** Something to configure. It knows whether it is already in place, so applying it twice is safe. */
export abstract class Setting {
  abstract readonly name: string;
  /** Whether applying it needs an administrator password. */
  readonly admin: boolean = false;
  /** Whether it only takes full effect after logging out and back in. */
  readonly needsLogout: boolean = false;

  /** What applying it results in, for --dry-run. */
  abstract describe(config: Config): string;

  abstract isApplied(config: Config): Promise<boolean>;

  /** The values that differ, for `macstrap diff`. Undefined if all it can tell is that something does. */
  async differences(_config: Config): Promise<Difference[] | undefined> {
    return undefined;
  }

  abstract apply(config: Config): Promise<void>;

  /** Undoes what would be left behind when the program it belongs to is uninstalled. */
  async remove(): Promise<void> {}

  async ensure(config: Config): Promise<Outcome> {
    if (await this.isApplied(config)) return "unchanged";
    await this.apply(config);
    return "changed";
  }
}
