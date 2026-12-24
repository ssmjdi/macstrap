import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Config } from "../core/config.ts";
import { ManualStep } from "../core/report.ts";
import { Setting } from "../core/setting.ts";
import { capture, home, run, succeeds } from "../core/shell.ts";

// Personal values go in ~/.gitconfig. Shared preferences are linked from home/.config/git/config.
const gitconfig = join(home, ".gitconfig");
const allowedSigners = join(home, ".ssh/allowed_signers");
const signProgram = "/Applications/1Password.app/Contents/MacOS/op-ssh-sign";
const agentSocket = join(home, "Library/Group Containers/2BUA8C4S2C.com.1password/t/agent.sock");

type Values = Record<string, string>;

async function hasValues(values: Values): Promise<boolean> {
  if (!existsSync(gitconfig)) return false; // Also avoids running git on a new Mac, which would open an install dialog.
  const current = await Promise.all(
    Object.keys(values).map((key) => capture(["git", "config", "--file", gitconfig, "--get", key])),
  );
  return Object.values(values).every((value, index) => value === current[index]);
}

async function setValues(values: Values): Promise<void> {
  for (const [key, value] of Object.entries(values)) await run(["git", "config", "--file", gitconfig, key, value]);
}

/** Whether 1Password's SSH agent is running. It only starts once you turn it on in 1Password. */
export const agentIsOn = () => succeeds(["test", "-S", agentSocket]);

/** The public keys that 1Password's SSH agent offers, without their comments. */
export async function agentKeys(): Promise<string[]> {
  if (!existsSync(agentSocket)) return [];
  const list = await capture(["env", `SSH_AUTH_SOCK=${agentSocket}`, "ssh-add", "-L"]);
  return (list ?? "").split("\n").filter((line) => /^(ssh|ecdsa|sk)-/.test(line)).map((line) => line.split(" ").slice(0, 2).join(" "));
}

export class GitIdentity extends Setting {
  readonly name = "Git name and email";

  describe({ user, git }: Config) {
    return `${user.name} <${git.email}>`;
  }

  isApplied(config: Config) {
    return hasValues(this.values(config));
  }

  apply(config: Config) {
    return setValues(this.values(config));
  }

  private values({ user, git }: Config): Values {
    return { "user.name": user.name, "user.email": git.email };
  }
}

export class GitSigning extends Setting {
  readonly name = "Git commit signing";

  describe({ git }: Config) {
    return git.signing === "off" ? "off" : `with an SSH key from ${git.signing_provider}`;
  }

  async isApplied({ git }: Config) {
    if (git.signing === "off") return hasValues({ "commit.gpgsign": "false" });
    if (!existsSync(gitconfig)) return false;
    const key = git.signing_key || (await capture(["git", "config", "--file", gitconfig, "--get", "user.signingkey"]));
    return Boolean(key) && (await hasValues(this.values(git, key!))) && (await this.isTrustedSigner(git, key!));
  }

  async apply({ git }: Config) {
    if (git.signing === "off") return setValues({ "commit.gpgsign": "false" });
    const key = git.signing_key || (await this.findKey(git));
    await setValues(this.values(git, key));
    if (!(await this.isTrustedSigner(git, key))) {
      const existing = existsSync(allowedSigners) ? (await Bun.file(allowedSigners).text()).trimEnd() + "\n" : "";
      await mkdir(dirname(allowedSigners), { recursive: true, mode: 0o700 });
      await Bun.write(allowedSigners, `${existing}${git.email} ${key}\n`);
    }
  }

  private async findKey(git: Config["git"]): Promise<string> {
    const keys = git.signing_provider === "1password" ? await agentKeys() : [];
    if (keys.length === 1) return keys[0]!;
    if (keys.length > 1) {
      throw new ManualStep(
        "Commit signing: 1Password has several SSH keys. Set `signing_key` under [git] in macstrap.local.toml to the public key to use, then run `macstrap sync`.",
      );
    }
    throw new ManualStep(
      git.signing_provider === "1password"
        ? "Commit signing: sign in to 1Password, turn on Settings > Developer > Use the SSH Agent, make sure it has an SSH key, then run `macstrap sync`."
        : "Commit signing: set `signing_key` under [git] in macstrap.local.toml, then run `macstrap sync`.",
    );
  }

  private values(git: Config["git"], key: string): Values {
    return {
      "gpg.format": "ssh",
      "gpg.ssh.program": git.signing_provider === "1password" ? signProgram : "ssh-keygen",
      "gpg.ssh.allowedSignersFile": allowedSigners,
      "user.signingkey": key,
      "commit.gpgsign": "true",
      "tag.gpgsign": "true",
    };
  }

  private async isTrustedSigner(git: Config["git"], key: string) {
    return existsSync(allowedSigners) && (await Bun.file(allowedSigners).text()).split("\n").includes(`${git.email} ${key}`);
  }
}

/** Writes the file that the linked ~/.ssh/config includes. */
export class SshAgent extends Setting {
  readonly name = "SSH agent";
  private readonly path = join(home, ".ssh/macstrap.conf");

  describe({ git }: Config) {
    return git.ssh_agent;
  }

  async isApplied(config: Config) {
    return existsSync(this.path) && (await Bun.file(this.path).text()) === this.contents(config);
  }

  async apply(config: Config) {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    await Bun.write(this.path, this.contents(config));
  }

  private contents({ git }: Config) {
    const header = "# Written by macstrap from ssh_agent in macstrap.toml.\n";
    return git.ssh_agent === "1password" ? `${header}Host *\n  IdentityAgent "${agentSocket}"\n` : header;
  }
}
