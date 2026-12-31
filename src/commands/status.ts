import { note } from "@clack/prompts";
import { loadConfig } from "../core/config.ts";
import { installedAmong } from "../core/program.ts";
import { profileFor } from "../profiles.ts";

/** Shows what is and isn't in place. Changes nothing. */
export async function status(): Promise<void> {
  const config = await loadConfig();
  const profile = profileFor(config);
  const programs = profile.installOrder();
  const installed = await installedAmong(programs);
  const width = Math.max(...programs.map((program) => program.name.length));
  const lines = programs.map((program) => `${installed.has(program) ? "✓" : "✗"} ${program.name.padEnd(width)}  ${program.id}`);
  note(lines.join("\n"), `Programs in "${profile.name}" (${installed.size} of ${programs.length} installed)`);

  const settings = [...programs.flatMap((program) => program.settings), ...profile.settings];
  const applied = await Promise.all(settings.map((setting) => setting.isApplied(config)));
  note(settings.map((setting, index) => `${applied[index] ? "✓" : "✗"} ${setting.name}`).join("\n"), "Settings");
}
