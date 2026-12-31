import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { cp, mkdir, rename, symlink } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { repoDir } from "./config.ts";
import { home } from "./shell.ts";

/** Something that belongs in the home folder as a link to the repo. A folder can be linked as a whole. */
export interface Link {
  target: string;
  source: string;
}

/** A file on this Mac that isn't linked, and isn't the same as the repo's. */
export interface FileDifference extends Link {
  /** False for a file in a linked folder that only this Mac has. */
  inRepo: boolean;
}

/** The part of mise.toml that says what's linked. */
export interface Group {
  root: string;
  entries?: Record<string, { source?: string; mode?: string }>;
}

const ignored = new Set([".DS_Store", ".gitkeep"]);
const isFile = (path: string) => existsSync(path) && statSync(path).isFile();
export const within = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);
export const isLinked = ({ target, source }: Link) => existsSync(target) && existsSync(source) && realpathSync(target) === realpathSync(source);

/** A path the way you'd type it. */
export const tilde = (path: string) => (within(path, home) ? path.replace(home, "~") : path);

/** The files in a folder and its subfolders, or just the file itself. */
export function filesIn(path: string): string[] {
  if (!existsSync(path)) return [];
  if (isFile(path)) return [path];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((entry) => !ignored.has(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter(isFile);
}

/** Works out what mise links, by its rules: every file under the root, except where an entry says otherwise. */
export class LinkMap {
  private readonly root: string;
  private readonly entries: (Link & { mode?: string })[];

  constructor(group: Group, repo: string, private readonly homeFolder: string) {
    this.root = join(repo, group.root);
    this.entries = Object.entries(group.entries ?? {}).map(([key, { source, mode }]) => {
      const target = key.replace(/^~/, homeFolder);
      return { target, source: join(this.root, source ?? relative(homeFolder, target)), mode };
    });
  }

  static async load(): Promise<LinkMap> {
    const config = Bun.TOML.parse(await Bun.file(join(repoDir, "mise.toml")).text()) as { dotfile_groups: { home: Group } };
    return new LinkMap(config.dotfile_groups.home, repoDir, home);
  }

  links(): Link[] {
    const eachFile = (folder: string, target: string) =>
      filesIn(folder).map((source) => ({ source, target: join(target, relative(folder, source)) }));
    const walked = eachFile(this.root, this.homeFolder).filter(
      (link) => !this.entries.some((entry) => within(link.source, entry.source) || within(link.target, entry.target)),
    );
    const listed = this.entries.flatMap(({ target, source, mode }) => (mode === "symlink-each" ? eachFile(source, target) : [{ target, source }]));
    return [...walked, ...listed];
  }

  /** Where a file in the home folder belongs in the repo. */
  sourceOf(path: string): string {
    const entry = this.entries.find(({ target }) => within(path, target));
    return entry ? join(entry.source, relative(entry.target, path)) : join(this.root, relative(this.homeFolder, path));
  }

  /** Whether a folder is linked as a whole, so anything created in it lands in the repo. */
  isWholeFolder(path: string): boolean {
    return this.entries.some(({ target, mode }) => target === path && mode === "symlink");
  }

  /** What linking would replace with something different. */
  differences(): FileDifference[] {
    return this.links().flatMap((link) => {
      if (!existsSync(link.target) || !existsSync(link.source) || isLinked(link)) return [];
      return filesIn(link.target).flatMap((target) => {
        const source = join(link.source, relative(link.target, target));
        const inRepo = existsSync(source);
        return inRepo && readFileSync(target).equals(readFileSync(source)) ? [] : [{ target, source, inRepo }];
      });
    });
  }
}

/** Copies this Mac's version into the repo, so that linking it changes nothing here. */
export async function copyToRepo({ target, source }: Link): Promise<void> {
  await mkdir(dirname(source), { recursive: true });
  await cp(target, source, { dereference: true });
}

/** Swaps a file that has been copied to the repo for a link to that copy, in one step. */
export async function replaceWithLink({ target, source }: Link): Promise<void> {
  const temporary = `${target}.macstrap-link`;
  await symlink(source, temporary);
  await rename(temporary, target);
}
