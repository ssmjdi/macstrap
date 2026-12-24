import { appendFileSync, mkdirSync, readdirSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const folder = join(homedir(), "Library/Logs/macstrap");
const runsToKeep = 30;

const now = () => new Date().toLocaleString("sv-SE"); // Local time, as 2026-12-25 09:30:00.

/** Everything this run does: each command with its output, each check, and each result. */
export const logFile = join(folder, `${now().replace(" ", "_").replaceAll(":", "-")}.log`);
export const latestLog = join(folder, "latest.log");

let started = false;

/** Starts this run's log, and deletes the oldest ones. Nothing is recorded before this. */
export function startLog(): void {
  mkdirSync(folder, { recursive: true });
  started = true;
  record(`macstrap ${process.argv.slice(2).join(" ")}`);
  // Renaming replaces the old link in one step, even if another run starts at the same time.
  const link = `${latestLog}.${process.pid}`;
  symlinkSync(logFile, link);
  renameSync(link, latestLog);
  const runs = readdirSync(folder).filter((name) => /^\d{4}-.*\.log$/.test(name)).sort();
  for (const name of runs.slice(0, -runsToKeep)) rmSync(join(folder, name));
}

export function record(message: string): void {
  if (started) appendFileSync(logFile, `[${now()}] ${message.trimEnd()}\n`);
}

export function recordError(context: string, error: unknown): void {
  record(`${context}: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
}
