import { log } from "@clack/prompts";
import type { Config } from "./config.ts";
import { record, recordError } from "./log.ts";
import type { Setting } from "./setting.ts";

/** Thrown when only the user can do something, such as flipping a switch in an app. */
export class ManualStep extends Error {}

export type Outcome = "installed" | "updated" | "changed" | "removed" | "unchanged";

/** Runs steps one by one. A failed step is recorded, and the run continues. */
export class Report {
  readonly failures: string[] = [];
  readonly manualSteps: string[] = [];
  readonly needsLogout: string[] = [];
  private unchanged = 0;

  async step(name: string, action: () => Promise<Outcome>): Promise<boolean> {
    try {
      const outcome = await action();
      record(`${name}: ${outcome}`);
      if (outcome === "unchanged") this.unchanged++;
      else log.success(`${name}: ${outcome}`);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      recordError(name, error);
      if (error instanceof ManualStep) {
        this.manualSteps.push(message);
        log.warn(`${name}: needs you, see below`);
        return true;
      }
      this.failures.push(name);
      log.error(`${name}: failed\n${message}`);
      return false;
    }
  }

  async apply(setting: Setting, config: Config): Promise<void> {
    await this.step(setting.name, async () => {
      const outcome = await setting.ensure(config);
      if (outcome === "changed" && setting.needsLogout) this.needsLogout.push(setting.name);
      return outcome;
    });
  }

  skip(name: string, reason: string): void {
    this.failures.push(name);
    record(`${name}: skipped, because ${reason}`);
    log.warn(`${name}: skipped, because ${reason}`);
  }

  summary(): string {
    const failed = this.failures.length ? `${this.failures.length} failed` : "nothing failed";
    return `${this.unchanged} already up to date, ${failed}`;
  }
}
