import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";
import { readPlist } from "./preferences.ts";

const domain = "com.apple.symbolichotkeys";
const showSpotlight = "64";
const activate = "/System/Library/PrivateFrameworks/SystemAdministration.framework/Resources/activateSettings";

/** Frees Cmd+Space for another launcher. Spotlight itself still works from the menu bar. */
export class SpotlightShortcut extends Setting {
  readonly name = "Spotlight shortcut";

  describe() {
    return "off, so Cmd+Space is free";
  }

  async isApplied() {
    const hotkeys = JSON.parse((await readPlist(domain, "AppleSymbolicHotKeys", "json")) ?? "{}");
    return hotkeys[showSpotlight]?.enabled === false;
  }

  apply() {
    return this.set(false);
  }

  override remove() {
    return this.set(true);
  }

  private async set(enabled: boolean) {
    // Space, its key code, and Command.
    const parameters = [32, 49, 1048576].map((number) => `<integer>${number}</integer>`).join("");
    const value = `<dict><key>enabled</key><${enabled}/><key>value</key><dict><key>parameters</key><array>${parameters}</array><key>type</key><string>standard</string></dict></dict>`;
    await run(["defaults", "write", domain, "AppleSymbolicHotKeys", "-dict-add", showSpotlight, value]);
    await capture([activate, "-u"]);
  }
}
