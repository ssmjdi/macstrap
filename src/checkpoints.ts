import { Checkpoint } from "./core/checkpoint.ts";
import { clearSecret, copySecret } from "./core/clipboard.ts";
import { loadConfig } from "./core/config.ts";
import { existsSync, readdirSync } from "node:fs";
import { capture, run, succeeds } from "./core/shell.ts";
import { unlockSudo } from "./core/sudo.ts";
import { agentIsOn } from "./settings/git.ts";

// What only you can do, and where to do it.

const settingsPage = (page: string) => [`x-apple.systempreferences:${page}`];

// 1Password signs these two settings, and resets them if anything but its own window changes them.
// https://support.1password.com/settings-security/
const onePasswordSettings = ["onepassword://settings/developers"];

export const onePasswordAgent = new Checkpoint("1Password", {
  steps: [
    "Sign in to 1Password",
    "In Settings > Developer, turn on Integrate with 1Password CLI",
    "On the same page, turn on Use the SSH Agent",
  ],
  opens: onePasswordSettings,
  isDone: agentIsOn,
});

export const onePasswordCommandLine = new Checkpoint("1Password CLI", {
  steps: [
    "In 1Password's Settings > Developer, turn on Integrate with 1Password CLI",
    "Choose Allow if macOS asks whether your terminal can access data from other apps",
    "Still waiting? In System Settings > Privacy & Security > Files & Folders, open your terminal and turn on Data shared by 1Password. Then quit the terminal, reopen it and run macstrap again",
  ],
  opens: onePasswordSettings,
  // Without macOS's permission, op says there are no accounts. Its output has your email address, so it isn't logged.
  isDone: () => succeeds(["sh", "-c", "op account list --format json | grep -q user_uuid"]),
});

export const appStoreReady = new Checkpoint("App Store", {
  steps: [
    "Sign in to the App Store: Store > Sign In",
    "In System Settings > Touch ID & Password, turn off Touch ID for purchases",
    "In System Settings > your name > Media & Purchases, set Free Downloads to Never Require",
    "The last two stop it from asking for your password for every app. You can turn Touch ID back on afterwards",
  ],
  opens: ["-a", "App Store"],
  prepare: async () => {
    const { password } = (await loadConfig()).app_store;
    if (password && (await copySecret(password))) return "Your Apple Account password is on the clipboard, from 1Password. Press Cmd+V to paste it";
  },
  cleanUp: clearSecret,
});

// Until it's accepted, Homebrew, git, python3 and Apple's other developer tools refuse to run.
export const xcodeLicence = new Checkpoint("Xcode licence", {
  steps: ["Read Apple's licence for Xcode, which opens in your browser", "Choose Accept to agree to it. macstrap then finishes setting up Xcode"],
  opens: ["https://www.apple.com/legal/sla/docs/xcode.pdf"],
  // Without Xcode, the command line tools are in use, and those need no licence.
  isDone: async () => !(await capture(["xcode-select", "-p"]))?.includes(".app/") || succeeds(["xcodebuild", "-license", "check"]),
  action: {
    label: "Accept",
    run: async () => {
      await unlockSudo();
      await run(["sudo", "xcodebuild", "-license", "accept"]);
      await run(["sudo", "xcodebuild", "-runFirstLaunch"]);
    },
  },
});

export const tailscaleExtension = new Checkpoint("Tailscale", {
  steps: ["In Login Items & Extensions > Network Extensions, turn on Tailscale", "Choose Allow if it asks to add a VPN configuration"],
  opens: settingsPage("com.apple.LoginItems-Settings.extension"),
  isDone: async () => /io\.tailscale\..*\[activated enabled\]/.test((await capture(["systemextensionsctl", "list"])) ?? ""),
});

const unrealFolder = "/Users/Shared/Epic Games";

export const unrealEngine = new Checkpoint("Unreal Engine", {
  steps: [
    "Sign in to the Epic Games Launcher",
    "In Unreal Engine > Library, click + and install the version you want. It needs Xcode and a lot of space",
  ],
  opens: ["-a", "Epic Games Launcher"],
  isDone: async () => existsSync(unrealFolder) && readdirSync(unrealFolder).some((name) => name.startsWith("UE_")),
});
