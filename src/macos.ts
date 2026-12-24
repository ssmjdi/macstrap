import { appleDeveloper, t3Code, xcode, zed } from "./catalog.ts";
import type { Setting } from "./core/setting.ts";
import { Dock } from "./settings/dock.ts";
import { KeyboardLayout } from "./settings/keyboard-layout.ts";
import { LogOutShortcut } from "./settings/log-out-shortcut.ts";
import { MacPreference, Preferences } from "./settings/preferences.ts";
import { SpotlightIndexing } from "./settings/spotlight-indexing.ts";
import { TimeZone } from "./settings/time-zone.ts";

// How macOS itself is set up, like catalog.ts is for programs.

export const dock = new Dock({ autohide: true }, [
  "/System/Applications/Apps.app", // Opens Spotlight.
  "/Applications/Safari.app",
  "/System/Applications/Mail.app",
  "/System/Applications/Calendar.app",
  "/System/Applications/App Store.app",
  t3Code,
  zed,
  xcode,
  appleDeveloper,
  "/System/Applications/iPhone Mirroring.app",
  "/System/Applications/System Settings.app",
]);

// Clicking the wallpaper still shows them for a moment. Your widgets and files aren't deleted.
export const desktop = new Preferences(
  "Desktop",
  [
    new MacPreference("com.apple.WindowManager", "StandardHideWidgets", true, "bool"),
    new MacPreference("com.apple.WindowManager", "StageManagerHideWidgets", true, "bool"),
    new MacPreference("com.apple.WindowManager", "StandardHideDesktopIcons", true, "bool"),
    new MacPreference("com.apple.WindowManager", "HideDesktop", true, "bool"),
  ],
  { description: "no widgets or icons", restarts: ["WindowManager"] },
);

export const spotlightIndexing = new SpotlightIndexing("off");

export const keyRepeat = new Preferences(
  "Key repeat",
  [
    new MacPreference("NSGlobalDomain", "ApplePressAndHoldEnabled", false, "bool"),
    // The fastest that System Settings offers.
    new MacPreference("NSGlobalDomain", "InitialKeyRepeat", 15, "int"),
    new MacPreference("NSGlobalDomain", "KeyRepeat", 2, "int"),
  ],
  { description: "holding a key repeats it, at the fastest rate", needsLogout: true },
);

// "Keyboard navigation" in System Settings.
export const keyboardNavigation = new Preferences(
  "Keyboard navigation",
  [new MacPreference("NSGlobalDomain", "AppleKeyboardUIMode", 2, "int")],
  { description: "Tab moves between all controls in dialogs, and Space presses them" },
);

export const keyboardLayout = new KeyboardLayout("ABC", 252);

export const timeZone = new TimeZone("Asia/Kolkata");

export const clock = new Preferences(
  "Clock",
  [
    new MacPreference("NSGlobalDomain", "AppleICUForce24HourTime", true, "bool"),
    new MacPreference("com.apple.menuextra.clock", "Show24Hour", true, "bool"),
    new MacPreference("com.apple.menuextra.clock", "ShowAMPM", false, "bool"),
  ],
  { description: "24-hour", restarts: ["ControlCenter"] },
);

export const logOutShortcut = new LogOutShortcut();

export const macSettings: Setting[] = [
  dock, desktop, spotlightIndexing, keyRepeat, keyboardNavigation, keyboardLayout, timeZone, clock, logOutShortcut,
];
