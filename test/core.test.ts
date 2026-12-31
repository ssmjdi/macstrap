import { describe, expect, test } from "bun:test";
import { Checkpoint } from "../src/core/checkpoint.ts";
import { merge, parseConfig } from "../src/core/config.ts";
import { Profile } from "../src/core/profile.ts";
import { Program, ProgramAddon, type ProgramOptions } from "../src/core/program.ts";
import { Report } from "../src/core/report.ts";
import { sudoRule } from "../src/core/sudo.ts";
import { profileFor } from "../src/profiles.ts";
import { MacPreference } from "../src/settings/preferences.ts";
import { mergeRows } from "../src/settings/switchblade-settings.ts";

class FakeProgram extends Program {
  readonly source = "test";

  constructor(id: string, options?: ProgramOptions) {
    super(id, options);
  }
  async isInstalled() {
    return false;
  }
  async install() {}
  async update() {
    return false;
  }
  async uninstall() {}
}

class FakeAddon extends ProgramAddon {
  readonly source = "test";
  async isInstalled() {
    return false;
  }
  async install() {}
  async update() {
    return false;
  }
  async uninstall() {}
}

const defaults = Bun.TOML.parse(await Bun.file(`${import.meta.dir}/../macstrap.toml`).text()) as Record<string, unknown>;
const ids = (profile: Profile) => profile.installOrder().map((program) => program.id);

describe("Profile", () => {
  const homebrew = new FakeProgram("homebrew");
  const node = new FakeProgram("node");
  const pi = new FakeProgram("pi", { needs: [node] });
  const blender = new FakeProgram("blender", { needs: [homebrew] });
  const base = new Profile("base", { programs: [pi, blender] });

  test("installs prerequisites first, and only when something needs them", () => {
    expect(ids(base)).toEqual(["node", "pi", "homebrew", "blender"]);
    expect(ids(base.extend("light", { exclude: [blender] }))).toEqual(["node", "pi"]);
  });

  test("refuses to exclude something another program needs", () => {
    expect(() => base.extend("broken", { exclude: [node] }).installOrder()).toThrow("pi needs node, which is excluded");
  });

  test("installs an add-on after its host, and leaves it out along with its host", () => {
    const gh = new FakeProgram("gh", { needs: [homebrew] });
    const stack = new FakeAddon(gh, "gh-stack");
    const withAddon = new Profile("addons", { programs: [stack, gh, pi] });
    expect(ids(withAddon)).toEqual(["homebrew", "gh", "gh-stack", "node", "pi"]);
    expect(ids(withAddon.extend("no-gh", { exclude: [gh] }))).toEqual(["node", "pi"]);
    expect(ids(withAddon.extend("no-stack", { exclude: [stack] }))).toEqual(["homebrew", "gh", "node", "pi"]);
  });

  test("can add back what a parent profile excluded", () => {
    const light = base.extend("light", { exclude: [blender] });
    expect(ids(light.extend("full", { add: [blender] }))).toContain("blender");
  });
});

describe("Config", () => {
  test("macstrap.toml is valid", () => {
    expect(parseConfig(defaults).user.name).toBe("Sangeeth Sudheer");
  });

  test("local values override single keys and keep the rest", () => {
    const config = parseConfig(defaults, { git: { email: "work@example.com" } });
    expect(config.git.email).toBe("work@example.com");
    expect(config.git.signing).toBe("ssh");
  });

  test("lists are replaced, not joined", () => {
    expect(merge({ a: [1, 2] }, { a: [3] })).toEqual({ a: [3] });
  });

  test("rejects misspelled keys and invalid hostnames", () => {
    expect(() => parseConfig(defaults, { machine: { host: "x" } })).toThrow("host");
    expect(() => parseConfig(defaults, { machine: { hostname: "my mac" } })).toThrow("letters, digits and hyphens");
  });
});

describe("profileFor", () => {
  test("leaves out App Store apps and their CLI when app_store is off", () => {
    const programs = ids(profileFor(parseConfig(defaults, { machine: { app_store: false } })));
    expect(programs).not.toContain("xcode");
    expect(programs).not.toContain("mas");
    expect(programs).toContain("sf-symbols");
  });

  test("names an unknown program or profile", () => {
    expect(() => profileFor(parseConfig(defaults, { programs: { exclude: ["blendr"] } }))).toThrow("blendr");
    expect(() => profileFor(parseConfig(defaults, { profile: "work" }))).toThrow("work");
  });

  test("program ids are unique", () => {
    const programs = ids(profileFor(parseConfig(defaults)));
    expect(new Set(programs).size).toBe(programs.length);
  });
});

test("MacPreference compares values the way `defaults` prints them", () => {
  const off = new MacPreference("d", "k", false, "bool");
  expect(off.matches("0")).toBe(true);
  expect(off.matches("1")).toBe(false);
  expect(off.matches(undefined)).toBe(false);
  expect(new MacPreference("d", "k", 0.001, "float").matches("0.001")).toBe(true);
  expect(new MacPreference("d", "k", "scale", "string").matches("genie")).toBe(false);
});

describe("sudoRule", () => {
  test("expires, in the time format sudo expects", () => {
    expect(sudoRule("sangeeth", new Date("2026-12-24T20:23:07.123Z"))).toBe(
      "sangeeth ALL=(ALL:ALL) NOTAFTER=20261224202307Z NOPASSWD: ALL",
    );
  });
});

describe("Checkpoint", () => {
  const reach = async (isDone?: () => Promise<boolean>) => {
    const report = new Report();
    const checkpoint = new Checkpoint("Sign in", { steps: ["Do it"], opens: ["/nowhere"], isDone });
    const results = [await checkpoint.reach(report, { unattended: true }), await checkpoint.reach(report, { unattended: true })];
    return { results, manualSteps: report.manualSteps };
  };

  test("says nothing when it's already done", async () => {
    expect(await reach(async () => true)).toEqual({ results: [true, true], manualSteps: [] });
  });

  test("is listed once, without waiting, when nobody is there", async () => {
    expect(await reach(async () => false)).toEqual({ results: [true, true], manualSteps: ["Sign in:\n  Do it"] });
    expect((await reach()).manualSteps).toHaveLength(1);
  });

  test("never acts for you when nobody is there to choose", async () => {
    let acted = false;
    const action = { label: "Accept", run: async () => void (acted = true) };
    const checkpoint = new Checkpoint("Licence", { steps: ["Read it"], opens: ["/nowhere"], isDone: async () => false, action });
    await checkpoint.reach(new Report(), { unattended: true });
    expect(acted).toBe(false);
  });
});

test("Xcode's licence comes first, because Homebrew refuses to run without it", () => {
  const xcode = profileFor(parseConfig(defaults)).installOrder().find((program) => program.id === "xcode");
  expect(xcode?.checkpoints.first).toBeDefined();
  expect(xcode?.checkpoints.first).toBe(xcode?.checkpoints.after);
});

test("1Password is set up before anything that could need it", () => {
  const order = ids(profileFor(parseConfig(defaults)));
  expect(order.indexOf("1password-cli")).toBeLessThan(order.indexOf("git"));
  expect(order.indexOf("1password-cli")).toBeLessThan(5);
});

describe("Switchblade's mergeRows", () => {
  const header = "# switchblade-overrides v2";
  const left = "H\tcmd:window_left_half\t15\t123\t✦⇧←";

  test("replaces the same settings and hotkeys, and keeps the rest", () => {
    const current = [header, "P\tapp:/A.app\t0", "H\tcmd:clipboard\t3\t9\t⌘⇧V", "H\tcmd:window_left_half\t13\t123\t✦←", "CT\t0", ""].join("\n");
    expect(mergeRows(current, ["CT\t1", left]).split("\n")).toEqual([
      header, "P\tapp:/A.app\t0", "H\tcmd:clipboard\t3\t9\t⌘⇧V", "CT\t1", left, "",
    ]);
  });

  test("starts a new file with the header Switchblade expects", () => {
    expect(mergeRows("", ["CT\t1"])).toBe(`${header}\nCT\t1\n`);
  });
});
