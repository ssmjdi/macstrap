import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { Setting } from "../core/setting.ts";
import { capture, home } from "../core/shell.ts";
import { MacPreference } from "./preferences.ts";

const builtInThemes = "/Applications/Xcode.app/Contents/SharedFrameworks";
const ownThemes = join(home, "Library/Developer/Xcode/UserData/FontAndColorThemes");
const appearances = [
  { appearance: "Light", preference: "XCFontAndColorCurrentTheme" },
  { appearance: "Dark", preference: "XCFontAndColorCurrentDarkTheme" },
];

/** Xcode's font is part of its theme, so this makes copies of the default themes that use another font. */
export class XcodeFont extends Setting {
  readonly name = "Xcode font";
  private readonly themes: { builtIn: string; file: string; preference: MacPreference }[];

  /** The font's PostScript names. */
  constructor(private readonly regular: string, private readonly bold: string) {
    super();
    this.themes = appearances.map(({ appearance, preference }) => {
      const file = `${regular} (${appearance}).xccolortheme`;
      return {
        builtIn: `Default (${appearance}).xccolortheme`,
        file: join(ownThemes, file),
        preference: new MacPreference("com.apple.dt.Xcode", preference, file, "string"),
      };
    });
  }

  describe() {
    return `${this.regular}, in copies of the default themes`;
  }

  async isApplied() {
    const applied = this.themes.map(
      async ({ file, preference }) => (await Bun.file(file).exists()) && preference.matches(await preference.read()),
    );
    return !(await Promise.all(applied)).includes(false);
  }

  async apply() {
    await mkdir(ownThemes, { recursive: true });
    for (const { builtIn, file, preference } of this.themes) {
      const [source] = await Array.fromAsync(
        new Bun.Glob(`*/Versions/A/Resources/FontAndColorThemes/${builtIn}`).scan({ cwd: builtInThemes, absolute: true }),
      );
      const theme = source && (await capture(["plutil", "-convert", "xml1", "-o", "-", source]));
      if (!theme) throw new Error(`Couldn't read Xcode's ${builtIn} theme`);
      await Bun.write(file, theme.replace(/SFMono-(\w+)/g, (_, weight) => (/bold|heavy/i.test(weight) ? this.bold : this.regular)));
      await preference.write();
    }
  }
}
