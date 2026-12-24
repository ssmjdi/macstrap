import { userInfo } from "node:os";
import { record } from "./log.ts";

const rulePath = "/etc/sudoers.d/macstrap";
const lifetime = 15 * 60_000;

// sudo ignores files with a dot in their name, so a rule only counts once visudo has accepted it and it's renamed.
const installRule = `set -e
file=$(mktemp ${rulePath}.XXXXXX)
trap 'rm -f "$file"' EXIT
printf '%s\\n' "$1" > "$file"
chmod 440 "$file"
visudo -cqf "$file"
mv -f "$file" ${rulePath}`;

/** Lets `account` use sudo without a password until `expires`. */
export function sudoRule(account: string, expires: Date): string {
  const time = expires.toISOString().replace(/\.\d+|[-:T]/g, "");
  return `${account} ALL=(ALL:ALL) NOTAFTER=${time} NOPASSWD: ALL`;
}

function allow(): boolean {
  const rule = sudoRule(userInfo().username, new Date(Date.now() + lifetime));
  const { success, stderr } = Bun.spawnSync(["sudo", "-n", "sh", "-c", installRule, "sh", rule], { stdin: "ignore" });
  if (!success) record(`couldn't write ${rulePath}: ${stderr.toString().trim()}`);
  return success;
}

function revoke(): void {
  const { success } = Bun.spawnSync(["sudo", "-n", "sh", "-c", `rm -f ${rulePath}; sudo -k`], { stdin: "ignore" });
  record(success ? "sudo needs a password again" : `couldn't remove ${rulePath}, which stops working within 15 minutes`);
}

let unlocked = false;

/**
 * Asks for the password once, for the whole run.
 *
 * Homebrew makes sudo forget the password each time it needs it, so keeping sudo's own approval fresh isn't enough.
 * Instead, a temporary rule lets this account use sudo without a password. It is renewed while macstrap runs and removed
 * when it exits. If macstrap is killed, the rule expires by itself.
 */
export async function unlockSudo(): Promise<void> {
  if (unlocked) return;
  const child = Bun.spawn(["sudo", "-v"], { stdin: "inherit", stdout: "inherit", stderr: "inherit" });
  if ((await child.exited) !== 0) throw new Error("macstrap needs an administrator password to continue");
  unlocked = true;
  process.on("exit", revoke);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => process.exit(130));
  if (allow()) record("sudo is unlocked for this run");
  setInterval(allow, 5 * 60_000).unref();
}
