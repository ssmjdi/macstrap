import { $ } from "bun";
import { closeSync, openSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { logFile, record } from "./log.ts";

export const home = homedir();
export const brewPrefix = process.env.HOMEBREW_PREFIX ?? "/opt/homebrew";

// Programs installed earlier in a run must be visible to the ones installed later.
process.env.PATH = [
  join(home, ".local/bin"),
  join(home, ".local/share/mise/shims"),
  join(brewPrefix, "bin"),
  "/usr/bin:/bin:/usr/sbin:/sbin",
].join(":");

export class CommandFailed extends Error {}

export interface RunOptions {
  env?: Record<string, string>;
  /** Run without a controlling terminal, so the command can't stop to ask questions. */
  unattended?: boolean;
}

const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)}s`;
const shorten = (text: string) => (text.length > 2000 ? `${text.slice(0, 2000)}… (${text.length} characters)` : text);

/** Runs a command with its output going to the log file. Throws with the last lines if it fails. */
export async function run(command: string[], { env, unattended = false }: RunOptions = {}): Promise<void> {
  record(`$ ${command.join(" ")}`);
  const started = performance.now();
  const start = statSync(logFile).size;
  const log = openSync(logFile, "a");
  try {
    const child = Bun.spawn(command, {
      cwd: home,
      env: { ...process.env, ...env },
      stdin: unattended ? "ignore" : "inherit",
      stdout: log,
      stderr: log,
      detached: unattended,
    });
    const code = await child.exited;
    const logged = statSync(logFile).size;
    record(`exited with ${code} after ${seconds(started)}`);
    if (code !== 0) {
      const output = readFileSync(logFile).subarray(start, logged).toString();
      const tail = output.split(/[\r\n]+/).filter((line) => line.trim()).slice(-5).join("\n");
      throw new CommandFailed(`${command.slice(0, 3).join(" ")} exited with ${code}\n${tail}`);
    }
  } finally {
    closeSync(log);
  }
}

/** Returns a command's trimmed output, or undefined if it fails or doesn't exist. */
export async function capture(command: string[]): Promise<string | undefined> {
  // Bun looks programs up in the PATH it started with unless it's told otherwise.
  const env = { ...process.env };
  if (!Bun.which(command[0]!, { PATH: env.PATH })) {
    record(`? ${command.join(" ")}\n${command[0]} isn't installed`);
    return undefined;
  }
  const started = performance.now();
  const child = Bun.spawn(command, { cwd: home, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [output, errors, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const details = [output, errors].map((text) => shorten(text.trim())).filter(Boolean);
  record([`? ${command.join(" ")}`, ...details, `exited with ${code} after ${seconds(started)}`].join("\n"));
  return code === 0 ? output.trim() : undefined;
}

export async function succeeds(command: string[]): Promise<boolean> {
  return (await capture(command)) !== undefined;
}

/** Downloads a vendor's install script, then runs it. */
export async function runInstallScript(
  url: string,
  { shell = "bash", args = [], ...options }: RunOptions & { shell?: "bash" | "sh"; args?: string[] } = {},
): Promise<void> {
  const response = await fetch(url);
  record(`downloaded ${url}: ${response.status}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  const script = await response.text();
  if (!script.startsWith("#!")) throw new Error(`${url} did not return a shell script`);
  const path = join((await $`mktemp -d`.text()).trim(), "install.sh");
  await Bun.write(path, script);
  await run([shell, path, ...args], options);
}
