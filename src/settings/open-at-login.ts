import { mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Setting } from "../core/setting.ts";
import { home } from "../core/shell.ts";

/** Opens an app in the background when you log in. */
export class OpenAtLogin extends Setting {
  readonly name: string;
  override readonly needsLogout = true;
  private readonly label: string;
  private readonly file: string;

  constructor(private readonly app: string) {
    super();
    this.name = `Open ${app} at login`;
    this.label = `macstrap.open-at-login.${app.toLowerCase().replaceAll(" ", "-")}`;
    this.file = join(home, "Library/LaunchAgents", `${this.label}.plist`);
  }

  describe() {
    return "in the background, without showing a window";
  }

  async isApplied() {
    const file = Bun.file(this.file);
    return (await file.exists()) && (await file.text()) === this.plist;
  }

  async apply() {
    await mkdir(dirname(this.file), { recursive: true });
    await Bun.write(this.file, this.plist);
  }

  override async remove() {
    await rm(this.file, { force: true });
  }

  private get plist() {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${this.label}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>--background</string>
    <string>--hide</string>
    <string>-a</string>
    <string>${Bun.escapeHTML(this.app)}</string>
  </array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
`;
  }
}
