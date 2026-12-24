import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Program, type ProgramOptions } from "../core/program.ts";
import { capture, home, run } from "../core/shell.ts";

interface Download {
  url: string;
  sha256?: string;
}

/** Where an app's newest version is found. */
export interface DownloadSource {
  /** Shown by --dry-run. */
  readonly page: string;
  latest(): Promise<Download>;
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response;
}

/** A link that always gives the newest version. */
export const directLink = (url: string): DownloadSource => ({ page: url, latest: async () => ({ url }) });

/** The feed that an app updates itself from. `pattern` matches the link to the newest version, which comes first. */
export const updateFeed = (feed: string, pattern: RegExp): DownloadSource => ({
  page: feed,
  async latest() {
    const url = (await (await get(feed)).text()).match(pattern)?.[0];
    if (!url) throw new Error(`${feed} has no download that macstrap recognises`);
    return { url };
  },
});

interface Release {
  assets: { name: string; browser_download_url: string; digest?: string }[];
}

/** The newest GitHub release. `asset` matches the name of its file for Apple Silicon Macs. */
export const githubRelease = (repo: string, asset: RegExp): DownloadSource => ({
  page: `https://github.com/${repo}/releases`,
  async latest() {
    const release = (await (await get(`https://api.github.com/repos/${repo}/releases/latest`)).json()) as Release;
    const file = release.assets.find(({ name }) => asset.test(name));
    if (!file?.digest) throw new Error(`The latest release of ${repo} has no Mac download with a checksum`);
    return { url: file.browser_download_url, sha256: file.digest.replace("sha256:", "") };
  },
});

interface DownloadedAppOptions extends ProgramOptions {
  name: string;
  from: DownloadSource;
  /** The Apple developer team that must have signed it. */
  team: string;
  /** Matches the app's file name in /Applications. Defaults to its name. */
  bundle?: RegExp;
}

/** A Mac app downloaded from its maker, as a zip or a disk image. For apps that update themselves. */
export class DownloadedApp extends Program {
  constructor(id: string, private readonly options: DownloadedAppOptions) {
    super(id, options);
  }

  get source() {
    return this.options.from.page;
  }

  async isInstalled() {
    return (await this.appPath()) !== undefined;
  }

  /** Some apps move themselves to the Applications folder in your home folder, such as Epic's launcher once you sign in. */
  override async appPath() {
    return (await this.findApp("/Applications")) ?? (await this.findApp(join(home, "Applications")));
  }

  async install() {
    const folder = await mkdtemp(join(tmpdir(), "macstrap-"));
    const archive = join(folder, "download");
    const contents = join(folder, "contents");
    let mounted = false;
    try {
      const { url, sha256 } = await this.options.from.latest();
      await run(["curl", "-fsSL", "--retry", "3", "-o", archive, url]);
      if (sha256) await run(["sh", "-c", 'echo "$1  $2" | shasum -a 256 -c -', "sh", sha256, archive]);

      await mkdir(contents);
      if ((await capture(["file", "--brief", archive]))?.startsWith("Zip")) {
        await run(["ditto", "-x", "-k", archive, contents]);
      } else {
        await run(["hdiutil", "attach", "-nobrowse", "-readonly", "-mountpoint", contents, archive]);
        mounted = true;
      }
      const app = await this.findApp(contents);
      if (!app) throw new Error(`The download from ${url} doesn't contain ${this.name}`);
      // Disk images can add Finder details to the app, which codesign rejects.
      const clean = join(folder, basename(app));
      await run(["ditto", "--norsrc", "--noextattr", app, clean]);
      await this.verify(clean);
      await run(["ditto", clean, join("/Applications", basename(app))]);
    } finally {
      if (mounted) await run(["hdiutil", "detach", "-force", contents]);
      await rm(folder, { recursive: true, force: true });
    }
  }

  async update() {
    return false;
  }

  async uninstall() {
    const app = await this.appPath();
    if (app) await rm(app, { recursive: true });
  }

  /** macOS only checks downloads made by a browser, so check here that the right team signed it and Apple notarized it. */
  private async verify(app: string) {
    const requirement = `=anchor apple generic and certificate leaf[subject.OU] = "${this.options.team}"`;
    await run(["codesign", "--verify", "--deep", "--strict", "-R", requirement, app]);
    await run(["spctl", "--assess", "--type", "execute", app]);
  }

  private async findApp(folder: string): Promise<string | undefined> {
    const matches = (file: string) => (this.options.bundle ? this.options.bundle.test(file) : file === `${this.name}.app`);
    const name = (await readdir(folder).catch(() => [])).find(matches);
    return name && join(folder, name);
  }
}
