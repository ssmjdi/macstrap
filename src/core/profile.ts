import { type Program, ProgramAddon } from "./program.ts";
import type { Setting } from "./setting.ts";

interface ProfileParts {
  programs: Program[];
  settings?: Setting[];
}

interface ProfileChanges {
  add?: Program[];
  settings?: Setting[];
  exclude?: (Program | Setting)[];
}

/** A named set of programs and Mac-wide settings. */
export class Profile {
  readonly programs: Program[];
  readonly settings: Setting[];

  constructor(readonly name: string, { programs, settings = [] }: ProfileParts, private readonly excluded: (Program | Setting)[] = []) {
    this.programs = programs;
    this.settings = settings;
  }

  /** Makes a new profile from this one. */
  extend(name: string, { add = [], settings = [], exclude = [] }: ProfileChanges): Profile {
    const isExcluded = (program: Program): boolean =>
      exclude.includes(program) || (program instanceof ProgramAddon && isExcluded(program.host));
    const programs = new Set([...this.programs.filter((program) => !isExcluded(program)), ...add]);
    const kept = this.settings.filter((setting) => !exclude.includes(setting));
    const added = new Set<Program | Setting>(add);
    const excluded = [...this.excluded, ...exclude].filter((item) => !added.has(item));
    return new Profile(name, { programs: [...programs], settings: [...kept, ...settings] }, excluded);
  }

  /** Every program to install, including prerequisites such as Homebrew, in install order. */
  installOrder(): Program[] {
    const order = new Set<Program>();
    const visit = (program: Program, path: Program[]) => {
      if (order.has(program)) return;
      if (path.includes(program)) throw new Error(`${program.name} depends on itself`);
      const parent = path.at(-1);
      if (parent && this.excluded.includes(program)) {
        throw new Error(`${parent.name} needs ${program.name}, which is excluded. Exclude ${parent.name} too, or keep ${program.name}.`);
      }
      for (const need of program.needs) visit(need, [...path, program]);
      order.add(program);
    };
    for (const program of this.programs) visit(program, []);
    return [...order];
  }
}
