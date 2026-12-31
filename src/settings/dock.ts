import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { Program } from "../core/program.ts";
import { type Difference, Setting } from "../core/setting.ts";
import { run } from "../core/shell.ts";
import { MacPreference, readPlist, restart } from "./preferences.ts";

const domain = "com.apple.dock";

const tile = (path: string) => `<dict>
  <key>tile-type</key><string>file-tile</string>
  <key>tile-data</key><dict><key>file-data</key><dict>
    <key>_CFURLString</key><string>${Bun.escapeHTML(pathToFileURL(path).href)}/</string>
    <key>_CFURLStringType</key><integer>15</integer>
  </dict></dict>
</dict>`;

/**
 * Pins exactly these apps, in this order, and removes everything else, including folders and recent apps.
 * Finder is always first and Trash is always last. An app that isn't installed joins once it is.
 */
export class Dock extends Setting {
  readonly name = "Dock";
  private readonly preferences: MacPreference[];

  /** Each app is a program from the catalog, or the path of an app that comes with macOS. */
  constructor(private readonly options: { autohide: boolean }, private readonly apps: (Program | string)[]) {
    super();
    this.preferences = [
      new MacPreference(domain, "show-recents", false, "bool"),
      new MacPreference(domain, "autohide", options.autohide, "bool"),
    ];
  }

  describe() {
    const apps = this.apps.map((app) => (app instanceof Program ? app.name : basename(app, ".app"))).join(", ");
    return this.options.autohide ? `${apps}; hidden until you point at it` : apps;
  }

  async isApplied() {
    return (await this.differences()).length === 0;
  }

  override async differences(): Promise<Difference[]> {
    const [pinned, others, wantedPaths, ...preferences] = await Promise.all([
      readPlist(domain, "persistent-apps", "xml1"),
      readPlist(domain, "persistent-others", "xml1"),
      this.installedPaths(),
      ...this.preferences.map((preference) => preference.read()),
    ]);
    // Compares file names, because macOS rewrites some paths, such as Safari's.
    const urls = [...(pinned ?? "").matchAll(/<key>_CFURLString<\/key>\s*<string>(.*?)\/?<\/string>/g)];
    const here = urls.map(([, url]) => basename(decodeURIComponent(url!), ".app")).join(", ");
    const wanted = wantedPaths.map((path) => basename(path, ".app")).join(", ");
    return [
      ...(here === wanted ? [] : [{ name: "apps", here, wanted }]),
      ...(others?.includes("<dict>") ? [{ name: "folders and files", here: "some", wanted: "none" }] : []),
      ...this.preferences
        .map((preference, index) => ({ name: preference.key, here: preferences[index], wanted: preference.wanted, preference }))
        .filter(({ preference, here }) => !preference.matches(here)),
    ];
  }

  async apply() {
    const tiles = (await this.installedPaths()).map(tile);
    await run(["defaults", "write", domain, "persistent-apps", "-array", ...tiles]);
    await run(["defaults", "write", domain, "persistent-others", "-array"]);
    for (const preference of this.preferences) await preference.write();
    await restart("Dock");
  }

  private async installedPaths(): Promise<string[]> {
    const paths = await Promise.all(this.apps.map((app) => (app instanceof Program ? app.appPath() : app)));
    return paths.filter((path) => path !== undefined);
  }
}
