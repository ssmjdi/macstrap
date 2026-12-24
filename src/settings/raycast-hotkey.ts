import { existsSync } from "node:fs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { recordError } from "../core/log.ts";
import { ManualStep } from "../core/report.ts";
import { Setting } from "../core/setting.ts";
import { home, run } from "../core/shell.ts";

const library =
  "/Applications/Raycast.app/Contents/Resources/macos-app_RaycastDesktopApp.bundle/Contents/Resources/backend/data.darwin-arm64.node";
const folder = join(home, "Library/Application Support/com.raycast.macos");

/**
 * Makes Cmd+Space open Raycast. Raycast has no command for this and encrypts its settings, so this prepares them before
 * it first starts, using the database module that ships inside Raycast. After that, they're Raycast's and yours to change.
 */
export class RaycastHotkey extends Setting {
  readonly name = "Raycast hotkey";

  describe() {
    return "Cmd+Space";
  }

  async isApplied() {
    return existsSync(join(folder, "settings_v2.db"));
  }

  async apply() {
    const draft = `${folder}.macstrap`;
    await rm(draft, { recursive: true, force: true });
    await mkdir(draft, { recursive: true });
    try {
      await run([process.execPath, join(import.meta.dir, "raycast-database.ts"), library, draft]);
      await mkdir(folder, { recursive: true });
      for (const file of await readdir(draft)) await rename(join(draft, file), join(folder, file));
    } catch (error) {
      recordError(this.name, error);
      throw new ManualStep("Raycast: set its hotkey yourself. In Settings > General, click Raycast Hotkey and press Cmd+Space.");
    } finally {
      await rm(draft, { recursive: true, force: true });
    }
  }
}
