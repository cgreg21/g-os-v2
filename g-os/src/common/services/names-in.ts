import GLib from 'gi://GLib';

/** The names in a folder of /proc or /sys, which are in memory: it is read at once. */
export function namesIn(folder: string): string[] {
  const names: string[] = [];
  const content = GLib.Dir.open(folder, 0);
  for (let name = content.read_name(); name; name = content.read_name()) names.push(name);
  content.close();
  return names;
}
