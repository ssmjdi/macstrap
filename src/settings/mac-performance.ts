import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Config } from "../core/config.ts";
import { ManualStep } from "../core/report.ts";
import { Setting } from "../core/setting.ts";
import { home } from "../core/shell.ts";
import { MacPreference, restart } from "./preferences.ts";

const global = "NSGlobalDomain";
const accessibility = "com.apple.universalaccess";

const performance = [
  new MacPreference(global, "NSAutomaticWindowAnimationsEnabled", false, "bool"),
  new MacPreference(global, "NSWindowResizeTime", 0.001, "float"),
  new MacPreference(global, "QLPanelAnimationDuration", 0, "float"),
  new MacPreference(global, "NSGlassTintAmount", 1, "float"), // The Liquid Glass slider, at its most opaque.
  new MacPreference("com.apple.dock", "launchanim", false, "bool"),
  new MacPreference("com.apple.dock", "mineffect", "scale", "string"),
  new MacPreference("com.apple.dock", "autohide-delay", 0, "float"),
  new MacPreference("com.apple.dock", "autohide-time-modifier", 0, "float"),
  new MacPreference("com.apple.dock", "expose-animation-duration", 0.1, "float"),
  new MacPreference("com.apple.finder", "DisableAllAnimations", true, "bool"),
  new MacPreference(accessibility, "reduceMotion", true, "bool"),
  new MacPreference(accessibility, "reduceTransparency", true, "bool"),
];

interface Result {
  changed: boolean;
  /** Whether macOS refused some of the changes. */
  blocked: boolean;
}

/** What each preference was before macstrap changed it. null means it wasn't set. */
type Previous = Record<string, string | null>;
const previousPath = join(home, ".local/state/macstrap/preferences.json");

/** "performance" cuts animations and transparency. "default" puts back only what macstrap changed. */
export class MacPerformance extends Setting {
  readonly name = "macOS animations and transparency";

  describe({ machine }: Config) {
    return machine.macos === "performance" ? "cut to a minimum" : "back to how they were";
  }

  async isApplied({ machine }: Config) {
    if (machine.macos === "default") return Object.keys(await this.readPrevious()).length === 0;
    const current = await Promise.all(performance.map((preference) => preference.read()));
    return performance.every((preference, index) => preference.matches(current[index]));
  }

  async apply({ machine }: Config) {
    const { changed, blocked } = machine.macos === "performance" ? await this.optimize() : await this.restore();
    if (changed) await restart("Dock", "Finder");
    if (blocked) {
      const state = machine.macos === "performance" ? "on" : "off";
      throw new ManualStep(
        `macOS blocked an accessibility setting. In System Settings > Accessibility, turn ${state} Reduce Motion (under Motion) and Reduce Transparency (under Display).`,
      );
    }
  }

  private async optimize(): Promise<Result> {
    const previous = await this.readPrevious();
    const result = { changed: false, blocked: false };
    for (const preference of performance) {
      const current = await preference.read();
      if (preference.matches(current)) continue;
      if (!(preference.id in previous)) previous[preference.id] = current ?? null;
      await this.writePrevious(previous); // Saved first, so an interrupted run can still be undone.
      if (await this.isBlocked(preference, () => preference.write())) {
        delete previous[preference.id];
        await this.writePrevious(previous);
        result.blocked = true;
      } else {
        result.changed = true;
      }
    }
    return result;
  }

  private async restore(): Promise<Result> {
    const previous = await this.readPrevious();
    const result = { changed: false, blocked: false };
    for (const preference of performance) {
      const before = previous[preference.id];
      if (before === undefined) continue;
      if (preference.matches(await preference.read())) {
        const undo = () => (before === null ? preference.delete() : preference.write(before));
        if (await this.isBlocked(preference, undo)) result.blocked = true;
        else result.changed = true;
      }
      delete previous[preference.id];
      await this.writePrevious(previous);
    }
    return result;
  }

  /** macOS only lets apps with Full Disk Access change accessibility settings. */
  private async isBlocked(preference: MacPreference, change: () => Promise<void>): Promise<boolean> {
    try {
      await change();
      return false;
    } catch (error) {
      if (preference.domain === accessibility) return true;
      throw error;
    }
  }

  private async readPrevious(): Promise<Previous> {
    const file = Bun.file(previousPath);
    return (await file.exists()) ? file.json() : {};
  }

  private async writePrevious(previous: Previous) {
    await mkdir(dirname(previousPath), { recursive: true });
    await Bun.write(previousPath, JSON.stringify(previous, null, 2));
  }
}
