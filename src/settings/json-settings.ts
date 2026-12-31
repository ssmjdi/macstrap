import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type Difference, Setting } from "../core/setting.ts";
import { home } from "../core/shell.ts";

/** Sets some keys of an app's JSON settings file, and leaves the rest to the app. */
export class JsonSettings extends Setting {
  private readonly path: string;

  constructor(readonly name: string, file: string, private readonly values: Record<string, unknown>, private readonly description: string) {
    super();
    this.path = join(home, file);
  }

  describe() {
    return this.description;
  }

  async isApplied() {
    const current = await this.read();
    return Object.entries(this.values).every(([key, value]) => Bun.deepEquals(current[key], value));
  }

  override async differences(): Promise<Difference[]> {
    const current = await this.read();
    return Object.entries(this.values)
      .filter(([key, value]) => !Bun.deepEquals(current[key], value))
      .map(([name, value]) => ({ name, here: JSON.stringify(current[name]), wanted: JSON.stringify(value) }));
  }

  async apply() {
    await mkdir(dirname(this.path), { recursive: true });
    await Bun.write(this.path, `${JSON.stringify({ ...(await this.read()), ...this.values }, null, 2)}\n`);
  }

  private async read(): Promise<Record<string, unknown>> {
    const file = Bun.file(this.path);
    return (await file.exists()) ? await file.json() : {};
  }
}
