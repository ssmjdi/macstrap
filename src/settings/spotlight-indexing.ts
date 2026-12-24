import { Setting } from "../core/setting.ts";
import { capture, run } from "../core/shell.ts";

export class SpotlightIndexing extends Setting {
  readonly name = "Spotlight indexing";
  override readonly admin = true;

  constructor(private readonly state: "on" | "off") {
    super();
  }

  describe() {
    return this.state;
  }

  async isApplied() {
    const status = (await capture(["mdutil", "-s", "/", "/System/Volumes/Data"])) ?? "";
    return status.includes("Indexing enabled") === (this.state === "on");
  }

  apply() {
    return run(["sudo", "mdutil", "-a", "-i", this.state]);
  }
}
