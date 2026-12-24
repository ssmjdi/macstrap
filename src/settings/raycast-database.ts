// Run by raycast-hotkey.ts as its own process, with the module's path and the new folder's path as arguments.

const [library, folder] = process.argv.slice(2);
const { DatabaseClient } = require(library!);

// Without a key, it uses Raycast's default one. Raycast replaces that with a key of its own when it first starts.
const database = new DatabaseClient(folder, "", () => {}, undefined);
const readHotkey = async () => (await database.settings.getGeneralSettings()).globalHotkey;

const hotkey = await readHotkey();
hotkey.kind.shortcut.modifiers = [{ modifier: "Meta" }]; // It starts out as Option+Space.
await database.settings.updateGeneralSetting({ type: "GlobalHotkey", value: hotkey });

const saved = await readHotkey();
await database.shutdown();
if (!Bun.deepEquals(saved, hotkey)) throw new Error("Raycast's settings didn't keep the new hotkey");
process.exit(0);

export {};
