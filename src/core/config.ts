import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { record } from "./log.ts";

export const repoDir = join(import.meta.dir, "../..");
const defaultsPath = join(repoDir, "macstrap.toml");
const localPath = join(repoDir, "macstrap.local.toml");

const Hostname = z.string().regex(/^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/, "use only letters, digits and hyphens");

const Config = z.strictObject({
  profile: z.string(),
  user: z.strictObject({
    name: z.string(),
    username: z.string(),
    shell: z.enum(["fish", "zsh"]),
  }),
  git: z.strictObject({
    email: z.email(),
    ssh_agent: z.enum(["1password", "system"]),
    signing: z.enum(["ssh", "off"]),
    signing_provider: z.enum(["1password", "system"]),
    signing_key: z.string(),
  }),
  machine: z.strictObject({
    hostname: Hostname.optional(),
    macos: z.enum(["default", "performance"]),
    app_store: z.boolean(),
    first_open: z.enum(["ask", "trust-notarized"]),
  }),
  app_store: z.strictObject({ password: z.union([z.literal(""), z.string().startsWith("op://")]) }),
  programs: z.strictObject({ exclude: z.array(z.string()) }),
});

export type Config = z.infer<typeof Config>;
type Table = { [key: string]: unknown };

const isTable = (value: unknown): value is Table =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Tables merge key by key. Anything else in `override` replaces the value in `base`. */
export function merge(base: Table, override: Table): Table {
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = result[key];
    result[key] = isTable(current) && isTable(value) ? merge(current, value) : value;
  }
  return result;
}

export function parseConfig(defaults: Table, local: Table = {}): Config {
  const result = Config.safeParse(merge(defaults, local));
  if (!result.success) throw new Error(`Invalid configuration\n${z.prettifyError(result.error)}`);
  return result.data;
}

export const isValidHostname = (value: string) => Hostname.safeParse(value).success;

const read = async (path: string) => Bun.TOML.parse(await Bun.file(path).text()) as Table;
const readLocal = async () => (existsSync(localPath) ? read(localPath) : {});

/** False until the setup questions have been answered on this Mac. */
export const isSetUp = () => existsSync(localPath);

export async function loadConfig(): Promise<Config> {
  const config = parseConfig(await read(defaultsPath), await readLocal());
  record(`config: ${JSON.stringify(config)}`);
  return config;
}

/** macstrap.local.toml with `changes` merged in, after checking that the result is still valid. */
export async function renderLocal(changes: Table): Promise<string> {
  const local = merge(await readLocal(), changes);
  parseConfig(await read(defaultsPath), local);
  return `# This Mac's overrides for macstrap.toml. Not committed. Rewritten by \`macstrap setup\`.\n\n${Bun.TOML.stringify(local)}`;
}

export async function saveLocal(changes: Table): Promise<void> {
  await Bun.write(localPath, await renderLocal(changes));
}
