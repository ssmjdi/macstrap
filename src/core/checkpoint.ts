import { cancel, log, note, select } from "@clack/prompts";
import type { Report } from "./report.ts";
import { record } from "./log.ts";
import { succeeds } from "./shell.ts";

interface CheckpointOptions {
  /** What to do, one step per line. */
  steps: string[];
  /** The app or settings page to show, as arguments for `open`. */
  opens: string[];
  /** Runs before asking. Returns an extra step to show, if there is one. */
  prepare?: () => Promise<string | undefined>;
  /** Something macstrap does for you, but only once you choose it. */
  action?: { label: string; run: () => Promise<void> };
  /** Runs once you've answered. */
  cleanUp?: () => void;
  /** Whether it's already done. Left out when macOS gives no way to tell. */
  isDone?: () => Promise<boolean>;
}

/** Something only you can do. The run waits here until it's done, or until you skip it. */
export class Checkpoint {
  private result?: Promise<boolean>;

  constructor(readonly name: string, private readonly options: CheckpointOptions) {}

  get canTellWhenDone(): boolean {
    return this.options.isDone !== undefined;
  }

  /**
   * Asks at most once per run, and returns false if you skipped it.
   * Without a terminal, or with --yes, it doesn't wait. The steps are then listed at the end of the run.
   */
  async reach(report: Report, { unattended }: { unattended: boolean }): Promise<boolean> {
    if (await this.options.isDone?.()) return true;
    return (this.result ??= this.ask(report, unattended || !process.stdin.isTTY));
  }

  private async ask(report: Report, unattended: boolean): Promise<boolean> {
    const done = !unattended && (await this.wait());
    record(`${this.name}: ${done ? "done" : unattended ? "left for later" : "skipped"}`);
    if (!done) report.manualSteps.push(`${this.name}:\n${this.options.steps.map((step) => `  ${step}`).join("\n")}`);
    return done || unattended;
  }

  private async wait(): Promise<boolean> {
    const { opens, isDone, prepare, cleanUp, action } = this.options;
    const extra = await prepare?.();
    const steps = [...this.options.steps, ...(extra ? [extra] : [])];
    note(steps.map((step, index) => `${index + 1}. ${step}`).join("\n"), this.name);
    await succeeds(["open", ...opens]);

    // The question disappears by itself as soon as the check passes.
    const finished = new AbortController();
    let answered = false;
    const watch = async () => {
      while (isDone && !answered) {
        if (await isDone()) return finished.abort();
        await Bun.sleep(3000);
      }
    };
    void watch();
    const answer = await select({
      message: action ? "Your choice:" : isDone ? "Waiting for you. This continues by itself." : "Continue when you're ready.",
      options: [
        { value: true, label: action?.label ?? (isDone ? "Check again" : "Done") },
        { value: false, label: "Skip for now" },
      ],
      signal: finished.signal,
    });
    answered = true;
    cleanUp?.();
    if (finished.signal.aborted) return true;
    if (typeof answer === "symbol") {
      cancel("Stopped. Run macstrap again to continue.");
      process.exit(130);
    }
    if (answer) await action?.run().catch((error: Error) => log.error(error.message));
    if (!answer || !isDone) return answer;
    return (await isDone()) || this.wait();
  }
}
