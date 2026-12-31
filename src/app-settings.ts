import { AndroidStudioFont } from "./settings/android-studio-font.ts";
import { CodexConfig } from "./settings/codex-config.ts";
import { JsonSettings } from "./settings/json-settings.ts";
import { OpenAtLogin } from "./settings/open-at-login.ts";
import { MacPreference, Preferences } from "./settings/preferences.ts";
import { RaycastHotkey } from "./settings/raycast-hotkey.ts";
import { SpotlightShortcut } from "./settings/spotlight-shortcut.ts";
import { SwitchbladeSettings } from "./settings/switchblade-settings.ts";
import { XcodeFont } from "./settings/xcode-font.ts";

// How Mac apps are set up. Only what differs from each app's defaults is listed.
// Apps that keep their settings in a file have it in home/: Rex's and ChatGPT's shortcuts, iTerm2's profile, VS Code and Zed.
// Terminals use Hack Nerd Font, and editors use Hack.

/** For apps that update themselves with Sparkle. Also answers the question they ask when first opened. */
const automaticUpdates = (domain: string) => [
  new MacPreference(domain, "SUEnableAutomaticChecks", true, "bool"),
  new MacPreference(domain, "SUAutomaticallyUpdate", true, "bool"),
];

const updatesOnly = (app: string, domain: string) =>
  new Preferences(`${app} settings`, automaticUpdates(domain), { description: "install updates automatically" });

const rex = "com.superlogical.rex";

export const rexSettings = [
  new Preferences(
    "Rex settings",
    [
      new MacPreference(rex, "Workspace.tabStyle", "vertical", "string"),
      new MacPreference(rex, "Workspace.sidebarPosition", "right", "string"),
      // The Quick Terminal fills the display that has the active window.
      new MacPreference(rex, "Workspace.quickTerminalPin", "top", "string"),
      new MacPreference(rex, "Workspace.quickTerminalPinWidthPercent", 100, "int"),
      new MacPreference(rex, "Workspace.quickTerminalPinHeightPercent", 100, "int"),
      new MacPreference(rex, "Workspace.quickTerminalDisplay", "withActiveWindow", "string"),
      new MacPreference(rex, "Workspace.showsWindowOnLaunch", false, "bool"),
      new MacPreference(rex, "Workspace.terminalFontName", "Hack Nerd Font", "string"),
    ],
    { description: "Hack Nerd Font, sidebar on the right, full-size Quick Terminal on the active display", needsLogout: true },
  ),
  new OpenAtLogin("Rex"),
];

export const iterm2Settings = [
  new Preferences(
    "iTerm2 settings",
    [
      ...automaticUpdates("com.googlecode.iterm2"),
      // The Guid in home/Library/Application Support/iTerm2/DynamicProfiles/macstrap.json
      new MacPreference("com.googlecode.iterm2", "Default Bookmark Guid", "macstrap", "string"),
    ],
    { description: "a profile with Hack Nerd Font and Natural Text Editing keys, and automatic updates" },
  ),
];

export const altTabSettings = [
  new Preferences("AltTab settings", [new MacPreference("com.lwouis.alt-tab-macos", "updatePolicy", "2", "string")], {
    description: "install updates automatically",
  }),
];

export const raycastSettings = [
  new Preferences("Raycast settings", [new MacPreference("com.raycast.macos", "raycast_OnboardingCompleted", true, "bool")], {
    description: "skip the welcome screens",
  }),
  // Needs SpotlightShortcut, which is in switchbladeSettings. Move that here if Raycast replaces Switchblade.
  new RaycastHotkey(),
];

// Its glass style and widgets are in home/.
export const switchbladeSettings = [
  // Goes first: without a K row, Switchblade opens with Cmd+Space only if Spotlight isn't using that when it starts.
  new SpotlightShortcut(),
  new SwitchbladeSettings(
    [
      "B\t1", // Menu bar icon
      "C\t2", // Copper accent colour
      "CT\t1", // Its own Cmd+Tab window switcher
      "FS\t0", // Files only show up in Search Files
      // 15 is Ctrl+Option+Cmd+Shift. After it come the key's code and the label to show.
      "H\tcmd:window_left_half\t15\t123\t✦⇧←",
      "H\tcmd:window_right_half\t15\t124\t✦⇧→",
      "H\tcmd:window_top_half\t15\t126\t✦⇧↑",
      "H\tcmd:window_bottom_half\t15\t125\t✦⇧↓",
      "H\tcmd:window_maximize\t15\t36\t✦⇧↵",
    ],
    "window shortcuts, its Cmd+Tab switcher, Copper accent, menu bar icon, and no files in the main search",
  ),
];

export const vlcSettings = [updatesOnly("VLC", "org.videolan.vlc")];
export const iinaSettings = [updatesOnly("IINA", "com.colliderli.iina")];
export const hyperkeySettings = [updatesOnly("Hyperkey", "com.knollsoft.Hyperkey")];
export const amphetamineSettings = [new OpenAtLogin("Amphetamine")];

export const t3CodeSettings = [
  new JsonSettings(
    "T3 Code fonts",
    ".t3/userdata/client-settings.json",
    { fontFamilyCode: "Hack", fontFamilyTerminal: "Hack Nerd Font" },
    "Hack for code, Hack Nerd Font for its terminal",
  ),
];
// The model isn't here: Codex defaults to OpenAI's newest, and naming one would keep you on it.
export const codexSettings = [
  new CodexConfig(
    { model_reasoning_effort: "xhigh", "desktop.keepRemoteControlAwakeWhilePluggedIn": true },
    "extra high reasoning, and stay awake for remote control while plugged in",
  ),
];
export const androidStudioSettings = [new AndroidStudioFont("Hack")];
export const xcodeSettings = [new XcodeFont("Hack-Regular", "Hack-Bold")];
