import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";

/** Sets a fixed time zone. If macOS was following the current location, it stops doing that. */
export class TimeZone extends Setting {
  readonly name = "Time zone";
  override readonly admin = true;

  constructor(private readonly zone: string) {
    super();
  }

  describe() {
    return this.zone;
  }

  async isApplied() {
    return (await capture(["readlink", "/etc/localtime"]))?.endsWith(`/zoneinfo/${this.zone}`) ?? false;
  }

  async apply() {
    await run(["sudo", "defaults", "write", "/Library/Preferences/com.apple.timezone.auto", "Active", "-bool", "false"]);
    await run(["sudo", "systemsetup", "-settimezone", this.zone]);
  }
}
