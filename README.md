# macstrap

Sets up a Mac the way I like it: programs, config files and macOS settings. Apple silicon only.

## New Mac

```sh
bash -c "$(curl -fsSL https://raw.githubusercontent.com/ssmjdi/macstrap/main/install.sh)"
```

This installs [mise](https://mise.jdx.dev), uses it to get bun, downloads this repo to `~/.macstrap`, and starts
`macstrap`. To look before you leap, add ` -- --dry-run`: that still installs mise and bun, but nothing else.

It asks for your password once. Until it exits, a rule in `/etc/sudoers.d/macstrap` lets your account use `sudo` without
it, because Homebrew makes `sudo` forget the password between programs. If macstrap is killed, the rule expires within
15 minutes.

macOS asks before opening each downloaded app for the first time. Setup offers to turn that off for apps from Homebrew
that Apple has notarized. Anything else still asks.

It then waits for you twice: early on to set up 1Password, and before the App Store apps to sign in there. The permissions
that apps need come together at the end.

## Commands

| Command | What it does |
|---|---|
| `macstrap` | Installs what's missing, updates the rest, and applies every setting |
| `macstrap sync` | Only applies settings and links config files |
| `macstrap diff` | Shows how this Mac's config files and settings differ from the repo's |
| `macstrap status` | Shows what is and isn't in place |
| `macstrap setup` | Asks the setup questions again |
| `macstrap permissions` | Goes through the permissions and other steps that only you can do |
| `macstrap add <file>` | Copies a config file into `home/`, over the version there, and links it back |
| `macstrap uninstall <id>` | Removes a program and keeps it off this Mac |

Add `--dry-run` to any of them to see what would change. Every command is safe to repeat.

If a config file or setting was changed on this Mac, `macstrap` and `macstrap sync` ask before replacing it. With `--yes` they
don't ask, but still back up each file to `~/.local/state/mise/dotfiles-backups`. Without a terminal to ask in, they leave it alone.

Each run writes a log of every command, its output and every result to `~/Library/Logs/macstrap/`. `latest.log` is the
last run, and `bootstrap.log` covers `install.sh`. The newest 30 are kept. They include your name and email, so check
them before sharing.

## Where things are

| To change | Edit |
|---|---|
| Which programs exist, and how they're installed | `src/catalog.ts` |
| Dock, desktop, keyboard, clock and other macOS settings | `src/macos.ts` |
| How Mac apps are set up | `src/app-settings.ts`, or `home/` if the app keeps its settings in a file |
| What it waits for you to do | `src/checkpoints.ts` |
| Which of those a Mac gets | `src/profiles.ts` |
| Name, email, shell, signing | `macstrap.toml` |
| Anything above, on one Mac only | `macstrap.local.toml` (not committed) |
| Config files | `home/`, which mirrors `~` |
| When mise tools update in the background | `mise.toml` |

Files in `home/` are linked, not copied, so editing `~/.config/fish/conf.d/aliases.fish` edits this repo. Commit and
push, then run `macstrap sync` on your other Macs. **This repo is public**: keep secrets out of `home/`, and put private
SSH hosts in `~/.ssh/config.local`.

Each commit is scanned for passwords, tokens and paths that name your home folder, by
[Betterleaks](https://github.com/betterleaks/betterleaks) through [Lefthook](https://lefthook.dev). macstrap installs both
and turns the scan on. The rules are in `.betterleaks.toml`.

### Coding agents

| Put this | Here | Read by |
|---|---|---|
| Instructions for every agent | `~/.agents/AGENTS.md` | Claude Code, Codex, Antigravity |
| Instructions only for Claude Code | `~/.claude/CLAUDE.md`, below the first line | Claude Code |
| Skills | `~/.agents/skills/<name>/SKILL.md` | Codex and Antigravity straight away, Claude Code after `macstrap sync` |
| Claude Code's agents, commands, rules, output styles, themes and workflows | Their folders in `~/.claude` | Claude Code |
| Antigravity's agents and rules | Their folders in `~/.gemini/config` | Antigravity |

These folders are linked whole, so new files in them land in `home/` by themselves. The [AGENTS.md](https://agents.md)
format only covers projects, so `mise.toml` links the shared file to where each agent looks for it.

## Adding things

A program is an instance of the class for how it's installed: `BrewFormula`, `BrewCask`, `MiseTool`, `AppStoreApp`,
`OfficialInstaller` for a maker's install script, or `DownloadedApp` for an app from its maker's site or GitHub. A plugin of another program is a `ProgramAddon`, such as `GhExtension`.

```ts
export const jq = new BrewFormula("jq");
```

A new way to install something is a subclass of `Program`, and a new kind of setting is a subclass of `Setting`.

A profile extends another one:

```ts
const workLight = defaultProfile.extend("work-light", { exclude: [blender, androidStudio, xcode, dock] });
```

## What macstrap can't do for you

- **Permissions**: macOS only lets a person grant these. `macstrap permissions` opens each page and lists the apps to turn on.
- **1Password**: sign in, then turn on its SSH agent and command-line access. macstrap opens the page and waits. It can't turn
  them on, because 1Password [undoes changes made from outside](https://support.1password.com/settings-security/). Its autofill shortcut is Cmd+\, which Rex uses to split, so change it
  in 1Password's settings.
- **Switchblade**: it opens with Cmd+Space, which macstrap turns off for Spotlight. To use another shortcut, change it in
  Switchblade. Quit it before you pull changes to its files in `home/`, because it only reads them when it starts and can
  write over them.
- **Unreal Engine**: macstrap installs the Epic Games Launcher. Sign in there and choose a version, because Epic offers no other
  way to get it on a Mac.
- **App Store**: sign in, and turn off asking for a password for free apps. Apple has no command for either, so macstrap
  copies the password from 1Password for you to paste, and clears it afterwards.
- **Claude and Claude Code**: sign in. Skills and plugins from your account come with it. The Claude app's own settings don't,
  because it keeps them in the same files as account IDs and sign-in tokens. Claude Code saves its changes to
  `home/.claude/settings.json`, so look through them before you commit.
- **Hex**: it dictates while you hold Option. Choose another key if that gets in the way of Option shortcuts.
- **Tailscale**: turn on its network extension. macstrap opens the page and waits.
- **Tailscale, ProtonVPN, Granola, Stremio, Chrome, Firefox**: sign in. Your settings come with your account.
- **GitHub CLI**: run `gh auth login`.
- **Xcode**: macstrap shows Apple's licence and accepts it only if you choose to.
- **Android Studio**: open it once to accept its licence and download its SDKs.
- **App Management**: your terminal needs this permission to finish installing some App Store apps. macstrap says so if that happens.

## Development

```sh
bun install
bun test
bun run typecheck
./install.sh --dry-run   # uses this checkout instead of ~/.macstrap
```
