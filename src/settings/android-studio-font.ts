import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Setting } from "../core/setting.ts";
import { home } from "../core/shell.ts";

const productInfo = "/Applications/Android Studio.app/Contents/Resources/product-info.json";

/** The editor font. Each Android Studio version has its own settings folder, and imports the previous one's. */
export class AndroidStudioFont extends Setting {
  readonly name = "Android Studio font";
  private readonly option: string;

  constructor(private readonly family: string) {
    super();
    this.option = `<option name="FONT_FAMILY" value="${Bun.escapeHTML(family)}" />`;
  }

  describe() {
    return this.family;
  }

  async isApplied() {
    const file = await this.file();
    return file !== undefined && (await file.exists()) && (await file.text()).includes(this.option);
  }

  async apply() {
    const file = await this.file();
    if (!file) throw new Error(`Can't tell Android Studio's version, because ${productInfo} is missing`);
    const current = (await file.exists())
      ? await file.text()
      : `<application>\n  <component name="DefaultFont">\n    <option name="VERSION" value="1" />\n  </component>\n</application>\n`;
    const component = '<component name="DefaultFont">';
    await mkdir(dirname(file.name!), { recursive: true });
    await file.write(current.replace(/\s*<option name="FONT_FAMILY"[^>]*>/, "").replace(component, `${component}\n    ${this.option}`));
  }

  private async file() {
    const info = Bun.file(productInfo);
    if (!(await info.exists())) return undefined;
    const { dataDirectoryName } = (await info.json()) as { dataDirectoryName: string };
    return Bun.file(join(home, "Library/Application Support/Google", dataDirectoryName, "options/editor-font.xml"));
  }
}
