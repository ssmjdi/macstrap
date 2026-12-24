import type { Config } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";

const names = ["ComputerName", "LocalHostName", "HostName"];

export const currentHostname = () => capture(["scutil", "--get", "LocalHostName"]);

export class Hostname extends Setting {
  readonly name = "Hostname";
  override readonly admin = true;

  describe({ machine }: Config) {
    return machine.hostname ?? "unchanged";
  }

  async isApplied({ machine }: Config) {
    if (!machine.hostname) return true;
    const current = await Promise.all(names.map((name) => capture(["scutil", "--get", name])));
    return current.every((value) => value === machine.hostname);
  }

  async apply({ machine }: Config) {
    for (const name of names) await run(["sudo", "scutil", "--set", name, machine.hostname!]);
  }
}
