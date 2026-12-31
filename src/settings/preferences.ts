import type { Config } from "../core/config.ts";
import { type Difference, Setting } from "../core/setting.ts";
import { capture, run, succeeds } from "../core/shell.ts";

type Value = boolean | number | string;

/** One `defaults` key. */
export class MacPreference {
  readonly id: string;

  constructor(readonly domain: string, readonly key: string, readonly value: Value, readonly type: "bool" | "int" | "float" | "string") {
    this.id = `${domain} ${key}`;
  }

  /** The value the way `defaults` prints it. */
  get wanted(): string {
    return String(typeof this.value === "boolean" ? Number(this.value) : this.value);
  }

  read(): Promise<string | undefined> {
    return capture(["defaults", "read", this.domain, this.key]);
  }

  matches(current: string | undefined): boolean {
    if (current === undefined) return false;
    return this.type === "string" ? current === this.value : Number(current) === Number(this.value);
  }

  write(value = String(this.value)): Promise<void> {
    return run(["defaults", "write", this.domain, this.key, `-${this.type}`, value]);
  }

  delete(): Promise<void> {
    return run(["defaults", "delete", this.domain, this.key]);
  }
}

/** Reads a preference that holds a list or table. */
export function readPlist(domain: string, key: string, format: "json" | "xml1"): Promise<string | undefined> {
  const script = 'defaults export "$1" - | plutil -extract "$2" "$3" -o - -';
  return capture(["sh", "-c", script, "sh", domain, key, format]);
}

export async function restart(...processes: string[]): Promise<void> {
  for (const name of processes) await succeeds(["killall", name]);
}

interface PreferencesOptions {
  description: string;
  /** Processes to restart so the change shows. */
  restarts?: string[];
  needsLogout?: boolean;
}

/** A group of `defaults` keys that belong together. */
export class Preferences extends Setting {
  override readonly needsLogout: boolean;

  constructor(readonly name: string, private readonly preferences: MacPreference[], private readonly options: PreferencesOptions) {
    super();
    this.needsLogout = options.needsLogout ?? false;
  }

  describe(_config: Config) {
    return this.options.description;
  }

  async isApplied() {
    const current = await Promise.all(this.preferences.map((preference) => preference.read()));
    return this.preferences.every((preference, index) => preference.matches(current[index]));
  }

  override async differences(): Promise<Difference[]> {
    const current = await Promise.all(this.preferences.map((preference) => preference.read()));
    return this.preferences
      .map((preference, index) => ({ name: preference.key, here: current[index], wanted: preference.wanted, matches: preference.matches(current[index]) }))
      .filter(({ matches }) => !matches);
  }

  async apply() {
    for (const preference of this.preferences) await preference.write();
    await restart(...(this.options.restarts ?? []));
  }
}
