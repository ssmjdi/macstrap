import { record } from "./log.ts";
import { succeeds } from "./shell.ts";

// The concealed type asks clipboard managers not to keep it, and "current host only" keeps it off your other devices.
const copy = `ObjC.import("AppKit");
const data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
if (data.length > 0) {
  const board = $.NSPasteboard.generalPasteboard;
  board.prepareForNewContentsWithOptions(1);
  board.setDataForType(data, "public.utf8-plain-text");
  board.setStringForType("", "org.nspasteboard.ConcealedType");
}
if (data.length == 0) $.exit(1);`;

// Leaves the clipboard alone if you've copied something else since.
const clear = `ObjC.import("AppKit");
const board = $.NSPasteboard.generalPasteboard;
if (board.types && board.types.containsObject("org.nspasteboard.ConcealedType")) board.clearContents;`;

/** Clears the clipboard if it still holds a secret from copySecret(). */
export const clearSecret = () => void Bun.spawnSync(["osascript", "-l", "JavaScript", "-e", clear], { stdout: "ignore", stderr: "ignore" });

/** Copies a secret from 1Password, given its op:// reference, and clears it when macstrap exits. It is never logged. */
export async function copySecret(reference: string): Promise<boolean> {
  const copied = await succeeds(["sh", "-c", 'set -o pipefail; op read -n "$1" | osascript -l JavaScript -e "$2" >/dev/null', "sh", reference, copy]);
  record(copied ? "copied a password from 1Password" : "couldn't copy the password from 1Password"); // betterleaks:allow
  if (copied) process.once("exit", clearSecret);
  return copied;
}
