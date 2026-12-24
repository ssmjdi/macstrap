import { existsSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";
import type { Config } from "../core/config.ts";
import { Setting } from "../core/setting.ts";
import { brewPrefix, capture, run } from "../core/shell.ts";

const paths = { fish: join(brewPrefix, "bin/fish"), zsh: "/bin/zsh" };

export class LoginShell extends Setting {
  readonly name = "Default shell";
  override readonly admin = true;
  private readonly account = userInfo().username;

  describe({ user }: Config) {
    return paths[user.shell];
  }

  async isApplied({ user }: Config) {
    const record = await capture(["dscl", ".", "-read", `/Users/${this.account}`, "UserShell"]);
    return record === `UserShell: ${paths[user.shell]}`;
  }

  async apply({ user }: Config) {
    const path = paths[user.shell];
    if (!existsSync(path)) throw new Error(`${path} doesn't exist, so it can't be the default shell`);
    const allowed = (await Bun.file("/etc/shells").text()).split("\n");
    if (!allowed.includes(path)) await run(["sudo", "sh", "-c", `echo '${path}' >> /etc/shells`]);
    await run(["sudo", "chsh", "-s", path, this.account]);
  }
}
