import { join } from "node:path";
import { type Difference, Setting } from "../core/setting.ts";
import { capture, home, run, succeeds } from "../core/shell.ts";

const file = join(home, ".config/switchblade/overrides.tsv");

/** What a row sets: its tag, and for a hotkey also the command it opens. */
const subject = (row: string) => row.split("\t").slice(0, row.startsWith("H\t") ? 2 : 1).join("\t");

/** Replaces the rows that set the same things as `rows`, and keeps all others. */
export function mergeRows(current: string, rows: string[]): string {
  const replaced = new Set(rows.map(subject));
  const kept = (current || "# switchblade-overrides v2").split("\n").filter((line) => line && !replaced.has(subject(line)));
  return `${[...kept, ...rows].join("\n")}\n`;
}

/**
 * Sets some rows of Switchblade's overrides.tsv. Its other rows can hold file paths, app names and server addresses, so
 * they stay on this Mac. https://github.com/anomalyco/switchblade/blob/dev/docs/SYNC.md explains each one.
 */
export class SwitchbladeSettings extends Setting {
  readonly name = "Switchblade settings";

  constructor(private readonly rows: string[], private readonly description: string) {
    super();
  }

  describe() {
    return this.description;
  }

  async isApplied() {
    return (await this.differences()).length === 0;
  }

  override async differences(): Promise<Difference[]> {
    const current = (await this.read()).split("\n");
    const value = (row?: string) => row?.slice(subject(row).length + 1).replaceAll("\t", " ");
    return this.rows
      .filter((row) => !current.includes(row))
      .map((row) => ({
        name: subject(row).replace("\t", " "),
        here: value(current.find((other) => subject(other) === subject(row))),
        wanted: value(row)!,
      }));
  }

  async apply() {
    // It only reads the file when it starts, and writes over it while it runs. Quitting fails if it isn't running.
    const wasRunning = await succeeds(["switchblade", "quit"]);
    const isRunning = async () => (await capture(["switchblade", "status"]))?.includes('"running":true');
    for (let tries = 0; tries < 20 && (await isRunning()); tries++) await Bun.sleep(500);
    await Bun.write(file, mergeRows(await this.read(), this.rows));
    // A new instance, because the old one can still be closing.
    if (wasRunning) await run(["open", "-n", "-g", "-a", "Switchblade", "--args", "--background"]);
  }

  private async read() {
    const current = Bun.file(file);
    return (await current.exists()) ? current.text() : "";
  }
}
