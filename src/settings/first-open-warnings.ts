import { readdir, realpath } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { brewPrefix, capture, run } from "../core/shell.ts";

const mark = "com.apple.quarantine";
const approved = 0x40;

/** The .app bundles that Homebrew installed. */
async function caskApps(): Promise<string[]> {
  const root = join(brewPrefix, "Caskroom");
  const list = (folder: string) => readdir(folder).catch(() => [] as string[]);
  const apps = new Set<string>();
  for (const id of await list(root)) {
    for (const version of await list(join(root, id))) {
      for (const file of await list(join(root, id, version))) {
        // Homebrew leaves a link here that points to where the app went.
        const app = file.endsWith(".app") && (await realpath(join(root, id, version, file)).catch(() => undefined));
        if (app) apps.add(app);
      }
    }
  }
  return [...apps];
}

/** Whether macOS would ask before opening it. Its flags are the first field, in hexadecimal. */
async function wouldAsk(app: string): Promise<boolean> {
  const value = await capture(["xattr", "-p", mark, app]);
  return value !== undefined && (parseInt(value, 16) & approved) === 0;
}

/** Apple has scanned a notarized app, and spctl fails if it was changed since or its approval was withdrawn. */
async function isNotarized(app: string): Promise<boolean> {
  const verdict = await capture(["sh", "-c", 'spctl --assess --type execute -vv "$1" 2>&1', "sh", app]);
  return verdict?.includes("source=Notarized Developer ID") ?? false;
}

async function appsToClear(): Promise<string[]> {
  const apps = await caskApps();
  const clear = await Promise.all(apps.map(async (app) => (await wouldAsk(app)) && (await isNotarized(app))));
  return apps.filter((_, index) => clear[index]);
}

/** Stops macOS asking "are you sure you want to open it?" for notarized Homebrew apps. Only if you chose that in setup. */
export class FirstOpenWarnings extends Setting {
  readonly name = "First-open warnings";

  describe() {
    return "off for Homebrew apps that Apple has notarized";
  }

  async isApplied({ machine }: Config) {
    return machine.first_open === "ask" || (await appsToClear()).length === 0;
  }

  async apply() {
    for (const app of await appsToClear()) await run(["xattr", "-dr", mark, app]);
  }
}
