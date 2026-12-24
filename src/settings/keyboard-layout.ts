import { Setting } from "../core/setting.ts";
import { run } from "../core/shell.ts";
import { readPlist } from "./preferences.ts";

const domain = "com.apple.HIToolbox";

interface InputSource {
  "KeyboardLayout Name"?: string;
}

/** Makes this the only keyboard layout. `id` and `layout` are macOS's own, as in `defaults read com.apple.HIToolbox`. */
export class KeyboardLayout extends Setting {
  readonly name = "Keyboard layout";
  override readonly needsLogout = true;

  constructor(private readonly layout: string, private readonly id: number) {
    super();
  }

  describe() {
    return this.layout;
  }

  async isApplied() {
    const sources: InputSource[] = JSON.parse((await readPlist(domain, "AppleEnabledInputSources", "json")) ?? "[]");
    const layouts = sources.flatMap((source) => source["KeyboardLayout Name"] ?? []);
    return Bun.deepEquals(layouts, [this.layout]);
  }

  async apply() {
    const layout = `<dict>
      <key>InputSourceKind</key><string>Keyboard Layout</string>
      <key>KeyboardLayout ID</key><integer>${this.id}</integer>
      <key>KeyboardLayout Name</key><string>${this.layout}</string>
    </dict>`;
    const emojiPicker = `<dict>
      <key>InputSourceKind</key><string>Non Keyboard Input Method</string>
      <key>Bundle ID</key><string>com.apple.CharacterPaletteIM</string>
    </dict>`;
    await run(["defaults", "write", domain, "AppleEnabledInputSources", "-array", layout, emojiPicker]);
    await run(["defaults", "write", domain, "AppleSelectedInputSources", "-array", layout]);
  }
}
