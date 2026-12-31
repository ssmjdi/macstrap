import {
  altTabSettings, amphetamineSettings, androidStudioSettings, codexSettings, hyperkeySettings, iinaSettings, iterm2Settings,
  raycastSettings, rexSettings, switchbladeSettings, t3CodeSettings, vlcSettings, xcodeSettings,
} from "./app-settings.ts";
import { onePasswordAgent, onePasswordCommandLine, tailscaleExtension, unrealEngine, xcodeLicence } from "./checkpoints.ts";
import { accessibility, screenRecording } from "./core/permission.ts";
import { AppStoreApp } from "./programs/app-store.ts";
import { directLink, DownloadedApp, githubRelease, updateFeed } from "./programs/downloaded-app.ts";
import { GhExtension } from "./programs/gh-extension.ts";
import { BrewCask, BrewFormula } from "./programs/homebrew.ts";
import { MiseTool } from "./programs/mise.ts";
import { OfficialInstaller } from "./programs/official-installer.ts";
import { GitIdentity, GitSigning } from "./settings/git.ts";
import { SecretScan } from "./settings/secret-scan.ts";

// Developer tools. Only Node has LTS releases, so the rest follow their newest stable version.
export const bun = new MiseTool("bun", "latest", { name: "Bun" });
export const node = new MiseTool("node", "lts", { name: "Node.js" });
export const rust = new MiseTool("rust", "stable", { name: "Rust" });
export const go = new MiseTool("go", "latest", { name: "Go" });
export const pnpm = new MiseTool("pnpm", "latest");
export const uv = new MiseTool("uv", "latest");
export const developerTools = [bun, node, rust, go, pnpm, uv];

// Command-line programs
export const fish = new BrewFormula("fish");
export const git = new BrewFormula("git", { settings: [new GitIdentity(), new GitSigning()] });
export const ffmpeg = new BrewFormula("ffmpeg", { name: "FFmpeg" });
export const watchman = new BrewFormula("watchman", { name: "Watchman" });
export const eza = new BrewFormula("eza");
export const bat = new BrewFormula("bat");
export const zoxide = new BrewFormula("zoxide");
export const ripgrep = new BrewFormula("ripgrep");
export const fd = new BrewFormula("fd");
export const fzf = new BrewFormula("fzf");
export const neovim = new BrewFormula("neovim", { name: "Neovim" });
export const gh = new BrewFormula("gh", { name: "GitHub CLI" });
// Scans each commit to this repo for secrets. Betterleaks is by the author of Gitleaks, which now only gets security fixes.
export const betterleaks = new BrewFormula("betterleaks", { name: "Betterleaks" });
export const lefthook = new BrewFormula("lefthook", { name: "Lefthook", needs: [git, betterleaks], settings: [new SecretScan()] });
export const ghStack = new GhExtension(gh, "github/gh-stack");
export const commandLine = [fish, git, ffmpeg, watchman, eza, bat, zoxide, ripgrep, fd, fzf, neovim, gh, ghStack, lefthook];

// Fonts
export const hackFont = new BrewCask("font-hack", { name: "Hack" });
export const hackNerdFont = new BrewCask("font-hack-nerd-font", { name: "Hack Nerd Font" });
export const fonts = [hackFont, hackNerdFont];

// Coding agents, installed the way each vendor recommends
export const claudeCode = new OfficialInstaller("claude-code", {
  name: "Claude Code",
  url: "https://claude.ai/install.sh",
  binary: ".local/bin/claude",
  updateArgs: ["update"],
  files: [".local/bin/claude", ".local/share/claude"],
});
export const codex = new OfficialInstaller("codex", {
  name: "Codex",
  url: "https://chatgpt.com/codex/install.sh",
  shell: "sh",
  env: { CODEX_NON_INTERACTIVE: "1" },
  binary: ".local/bin/codex",
  updateArgs: ["update"],
  files: [".local/bin/codex", ".local/bin/codex-code-mode-host", ".codex/packages"],
  settings: codexSettings, // ChatGPT reads the same file.
});
export const antigravityCli = new OfficialInstaller("antigravity-cli", {
  name: "Antigravity CLI",
  url: "https://antigravity.google/cli/install.sh",
  binary: ".local/bin/agy",
  updateArgs: ["update"],
  files: [".local/bin/agy"],
});
export const openCode = new OfficialInstaller("opencode", {
  name: "OpenCode",
  url: "https://opencode.ai/v2/install",
  args: ["--no-modify-path"], // home/.config/fish already adds it to PATH.
  binary: ".opencode/bin/opencode",
  updateArgs: ["upgrade"],
  files: [".opencode/bin"],
});
export const pi = new OfficialInstaller("pi", {
  name: "Pi",
  needs: [node],
  url: "https://pi.dev/install.sh",
  shell: "sh",
  binary: ".local/bin/pi",
  updateArgs: ["update", "self"],
  files: [".local/bin/pi", ".pi/agent/bin/pi"],
});
export const codingAgents = [claudeCode, codex, antigravityCli, openCode, pi];

// Mac apps
export const onePassword = new BrewCask("1password", { name: "1Password", checkpoints: { after: onePasswordAgent } });
export const onePasswordCli = new BrewCask("1password-cli", {
  name: "1Password CLI",
  needs: [onePassword],
  checkpoints: { after: onePasswordCommandLine },
});
export const raycast = new BrewCask("raycast", {
  name: "Raycast",
  settings: raycastSettings,
  permissions: [accessibility],
});
export const switchblade = new BrewCask("anomalyco/tap/switchblade", {
  name: "Switchblade",
  settings: switchbladeSettings,
  permissions: [accessibility],
});
export const vlc = new BrewCask("vlc", { name: "VLC", settings: vlcSettings });
export const iina = new BrewCask("iina", { name: "IINA", settings: iinaSettings });
export const blender = new BrewCask("blender", { name: "Blender" });
export const vsCode = new BrewCask("visual-studio-code", { name: "Visual Studio Code" });
export const zed = new BrewCask("zed", { name: "Zed" });
export const androidStudio = new BrewCask("android-studio", { name: "Android Studio", settings: androidStudioSettings });
export const chrome = new BrewCask("google-chrome", { name: "Google Chrome" });
export const firefox = new BrewCask("firefox", { name: "Firefox" });
export const iterm2 = new BrewCask("iterm2", { name: "iTerm2", settings: iterm2Settings });
export const rex = new BrewCask("rex-app", { name: "Rex", settings: rexSettings });
export const tailscale = new BrewCask("tailscale-app", { name: "Tailscale", checkpoints: { last: tailscaleExtension } });
export const protonVpn = new BrewCask("protonvpn", { name: "ProtonVPN" });
export const hyperkey = new BrewCask("hyperkey", { name: "Hyperkey", settings: hyperkeySettings, permissions: [accessibility] });
export const altTab = new BrewCask("alt-tab", {
  name: "AltTab",
  settings: altTabSettings,
  permissions: [accessibility, screenRecording],
});
export const stremio = new BrewCask("stremio", { name: "Stremio" });
export const granola = new BrewCask("granola", { name: "Granola" });
export const hex = new BrewCask("anomalyco/tap/hex", { name: "Hex", permissions: [accessibility] });
export const amphetamine = new AppStoreApp("amphetamine", 937984704, { name: "Amphetamine", settings: amphetamineSettings });
export const figma = new BrewCask("figma", { name: "Figma" });

// Mac apps from their makers' own sites
export const t3Code = new DownloadedApp("t3-code", {
  name: "T3 Code",
  from: githubRelease("pingdotgg/t3code", /^T3-Code-.*-arm64\.zip$/),
  team: "ARK85ZXQ4Z",
  bundle: /^T3 Code( \((Alpha|Beta)\))?\.app$/,
  settings: t3CodeSettings,
});
export const chatGpt = new DownloadedApp("chatgpt", {
  name: "ChatGPT",
  // The link OpenAI used before July 2026 now gives you ChatGPT Classic.
  from: updateFeed(
    "https://persistent.oaistatic.com/codex-app-prod/appcast.xml",
    /https:\/\/persistent\.oaistatic\.com\/codex-app-prod\/ChatGPT-darwin-arm64-[\d.]+\.zip/,
  ),
  team: "2DC432GLL2",
});
export const claude = new DownloadedApp("claude", {
  name: "Claude",
  from: updateFeed(
    "https://downloads.claude.ai/releases/darwin/universal/RELEASES.json",
    /https:\/\/downloads\.claude\.ai\/releases\/darwin\/universal\/[\d.]+\/Claude-\w+\.zip/,
  ),
  team: "Q6L2SF6YDW",
});
// Antigravity IDE, Google's code editor, is a separate app.
export const antigravity = new DownloadedApp("antigravity", {
  name: "Antigravity",
  // From app-update.yml inside the app.
  from: updateFeed(
    "https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/latest-arm64-mac.yml",
    /https:\/\/storage\.googleapis\.com\/antigravity-public\/antigravity-hub\/[\d.-]+\/darwin-arm\/Antigravity\.zip/,
  ),
  team: "EQHXZ8M8AV",
});
// Unreal Engine for Mac only comes through this launcher, once you've signed in to it.
export const epicGamesLauncher = new DownloadedApp("epic-games-launcher", {
  name: "Epic Games Launcher",
  from: directLink("https://launcher-public-service-prod06.ol.epicgames.com/launcher/api/installer/download/EpicGamesLauncher.dmg"),
  team: "96DBZ92D3Y",
  checkpoints: { last: unrealEngine },
});
export const apps = [
  onePassword, onePasswordCli,
  // raycast, // Off while Switchblade is the launcher. Both open with Cmd+Space, so change one if you turn this back on.
  switchblade, vlc, iina, blender, vsCode, zed, androidStudio, chrome, firefox, iterm2, rex, tailscale, protonVpn, hyperkey,
  altTab, stremio, granola, hex, figma, amphetamine, t3Code, chatGpt, claude, antigravity, epicGamesLauncher,
];

// Apple's developer apps
export const safariPreview = new BrewCask("safari-technology-preview", { name: "Safari Technology Preview" });
export const sfSymbols = new BrewCask("sf-symbols", { name: "SF Symbols" });
export const appleDeveloper = new AppStoreApp("apple-developer", 640199958, { name: "Developer" });
export const testFlight = new AppStoreApp("testflight", 899247664, { name: "TestFlight" });
export const transporter = new AppStoreApp("transporter", 1450874784, { name: "Transporter" });
export const appleConfigurator = new AppStoreApp("apple-configurator", 1037126344, { name: "Apple Configurator" });
// Includes Icon Composer: Xcode > Open Developer Tool.
export const xcode = new AppStoreApp("xcode", 497799835, {
  name: "Xcode",
  settings: xcodeSettings,
  checkpoints: { first: xcodeLicence, after: xcodeLicence },
});
export const appleDeveloperApps = [
  safariPreview, sfSymbols, appleDeveloper, testFlight, transporter, appleConfigurator, xcode,
];
