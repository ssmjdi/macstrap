import { existsSync } from "node:fs";
import { appStoreReady } from "../checkpoints.ts";
import { Program, type ProgramOptions } from "../core/program.ts";
import { capture, run } from "../core/shell.ts";
import { BrewFormula } from "./homebrew.ts";

export const mas = new BrewFormula("mas", { name: "Mac App Store CLI" });

/** An app from the Mac App Store. Needs an Apple Account signed in to the App Store. */
export class AppStoreApp extends Program {
  /** Set once you cancel the App Store's sign-in, so the remaining apps don't each ask again. */
  private static cancelled = false;

  constructor(id: string, readonly storeId: number, { needs = [], checkpoints, ...options }: ProgramOptions & { name: string }) {
    super(id, { ...options, needs: [mas, ...needs], checkpoints: { ...checkpoints, before: appStoreReady } });
  }

  get source() {
    return `App Store, ${this.link}`;
  }

  private get link() {
    return `https://apps.apple.com/app/id${this.storeId}`;
  }

  async isInstalled() {
    // mas only sees apps that Spotlight has indexed, so look for the app itself. An interrupted install has no receipt.
    const path = await this.appPath();
    return path ? existsSync(`${path}/Contents/_MASReceipt/receipt`) : this.isListed("list");
  }

  override async appPath() {
    const path = `/Applications/${this.name}.app`;
    return existsSync(path) ? path : undefined;
  }

  async install() {
    if (AppStoreApp.cancelled) throw new Error("Not tried, because the App Store sign-in was cancelled");
    try {
      await run(["mas", "get", String(this.storeId)]);
    } catch (error) {
      AppStoreApp.cancelled = (error as Error).message.includes("Code=-128");
      if (AppStoreApp.cancelled) throw new Error("The App Store sign-in was cancelled. Sign in to the App Store, then run macstrap again");
      if ((error as Error).message.includes("_MASReceipt")) {
        throw new Error(
          "macOS didn't let your terminal finish installing it. In System Settings > Privacy & Security > App Management, turn on your terminal. Then quit the terminal, reopen it and run macstrap again",
        );
      }
      throw new Error(`Check that you're signed in to the App Store, or install it from ${this.link}\n${(error as Error).message}`);
    }
  }

  /** With Spotlight indexing off, mas sees no apps, and the App Store's own automatic updates take over. */
  async update() {
    if (!(await this.isListed("outdated"))) return false;
    await run(["mas", "update", String(this.storeId)]);
    return true;
  }

  uninstall() {
    return run(["mas", "uninstall", String(this.storeId)]);
  }

  private async isListed(command: "list" | "outdated") {
    const lines = ((await capture(["mas", command])) ?? "").split("\n");
    return lines.some((line) => line.trim().split(/\s+/)[0] === String(this.storeId));
  }
}
