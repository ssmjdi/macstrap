import { join } from "node:path";
import { record } from "../core/log.ts";
import { type Difference, Setting } from "../core/setting.ts";
import { home } from "../core/shell.ts";

const folder = join(home, ".codex");

/** Asks Codex to do something through its app server, which is how the ChatGPT app and editors talk to it. */
async function askCodex(method: string, params: unknown): Promise<void> {
  record(`$ codex app-server: ${method} ${JSON.stringify(params)}`);
  const server = Bun.spawn([join(home, ".local/bin/codex"), "app-server"], {
    cwd: home,
    env: { ...process.env, CODEX_HOME: folder },
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
    timeout: 30_000,
  });
  const messages = [
    { id: 0, method: "initialize", params: { clientInfo: { name: "macstrap", version: "1" } } },
    { method: "initialized" },
    { id: 1, method, params },
  ];
  const errors = new Response(server.stderr).text();
  server.stdin.write(messages.map((message) => `${JSON.stringify(message)}\n`).join(""));
  await server.stdin.flush();

  // It drops unfinished requests when its input closes, so wait for the answer first.
  const decoder = new TextDecoder();
  let output = "";
  let answer: { error?: { message: string } } | undefined;
  for await (const chunk of server.stdout) {
    output += decoder.decode(chunk, { stream: true });
    const lines = output.split("\n").slice(0, -1);
    answer = lines.map((line) => JSON.parse(line)).find((message) => message.id === 1);
    if (answer) break;
  }
  await server.stdin.end();
  await server.exited;
  if (!answer) throw new Error(`Codex stopped without answering\n${(await errors).trim()}`);
  record(JSON.stringify(answer));
  if (answer.error) throw new Error(`Codex refused: ${answer.error.message}`);
}

/**
 * Sets some keys of Codex's config.toml, which the ChatGPT app uses too.
 * Codex keeps trusted projects, plugins and MCP servers in the same file, so it makes the change itself.
 */
export class CodexConfig extends Setting {
  readonly name = "Codex settings";

  /** `values` has a dotted path for each key, such as "desktop.preventSleepWhileRunning". */
  constructor(private readonly values: Record<string, unknown>, private readonly description: string) {
    super();
  }

  describe() {
    return this.description;
  }

  async isApplied() {
    return (await this.differences()).length === 0;
  }

  override async differences(): Promise<Difference[]> {
    const file = Bun.file(join(folder, "config.toml"));
    const config: any = (await file.exists()) ? Bun.TOML.parse(await file.text()) : {};
    const valueAt = (path: string) => path.split(".").reduce((table, key) => table?.[key], config);
    return Object.entries(this.values)
      .filter(([path, value]) => !Bun.deepEquals(valueAt(path), value))
      .map(([name, value]) => ({ name, here: JSON.stringify(valueAt(name)), wanted: JSON.stringify(value) }));
  }

  async apply() {
    const edits = Object.entries(this.values).map(([keyPath, value]) => ({ keyPath, value, mergeStrategy: "replace" }));
    await askCodex("config/batchWrite", { edits });
  }
}
