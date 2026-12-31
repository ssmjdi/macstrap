import type { Checkpoint } from "./checkpoint.ts";
import type { Permission } from "./permission.ts";
import type { Setting } from "./setting.ts";

export interface ProgramOptions {
  /** Shown in output. Defaults to the id. */
  name?: string;
  /** Programs that must be installed first. */
  needs?: Program[];
  /** Applied after everything is installed, and on every `macstrap sync`. */
  settings?: Setting[];
  /** macOS permissions that you're asked to turn on after it's installed. */
  permissions?: Permission[];
  /** What only you can do for it. */
  checkpoints?: Checkpoints;
}

export interface Checkpoints {
  /** Before anything else in the run, even if it isn't installed, because it can stop other programs from installing. */
  first?: Checkpoint;
  /** Before installing it. */
  before?: Checkpoint;
  /** Right after installing it, and on later runs if it isn't done, because other steps depend on it. */
  after?: Checkpoint;
  /** At the end of the run that installs it, or of any run if it can tell that it isn't done. */
  last?: Checkpoint;
}

/** Anything macstrap can install. Subclasses only differ in how they install it. */
export abstract class Program {
  readonly name: string;
  readonly needs: Program[];
  readonly settings: Setting[];
  readonly permissions: Permission[];
  readonly checkpoints: Checkpoints;

  constructor(readonly id: string, { name = id, needs = [], settings = [], permissions = [], checkpoints = {} }: ProgramOptions = {}) {
    this.name = name;
    this.needs = needs;
    this.settings = settings;
    this.permissions = permissions;
    this.checkpoints = checkpoints;
  }

  /** Where it comes from, for --dry-run. */
  abstract readonly source: string;

  abstract isInstalled(): Promise<boolean>;
  abstract install(): Promise<void>;
  /** Returns whether a newer version was installed. */
  abstract update(): Promise<boolean>;
  abstract uninstall(): Promise<void>;

  /** The path of its .app, if it has one and it's installed. */
  async appPath(): Promise<string | undefined> {
    return undefined;
  }
}

export async function installedAmong(programs: Program[]): Promise<Set<Program>> {
  const installed = await Promise.all(programs.map((program) => program.isInstalled()));
  return new Set(programs.filter((_, index) => installed[index]));
}

/** An extension or plugin of another program. It is installed after its host, and left out whenever the host is. */
export abstract class ProgramAddon extends Program {
  constructor(readonly host: Program, id: string, { needs = [], ...options }: ProgramOptions = {}) {
    super(id, { ...options, needs: [host, ...needs] });
  }
}
