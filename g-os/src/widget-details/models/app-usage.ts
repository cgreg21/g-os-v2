/** What an application uses, over all its processes. */
export interface AppUsage {
  /** The desktop file. */
  readonly id: string;
  readonly name: string;
  /** Percentage of the whole processor; null until the second reading. */
  readonly cpu: number | null;
  /** In bytes, without the files the system keeps in memory. */
  readonly memory: number;
}

/**
 * The application of a control group, from the name systemd asks for: « app-gnome-org.gnome.Nautilus-1234.scope »,
 * « app-org.gnome.Calendar@autostart.service » or « dbus-:1.2-org.gnome.Maps@0.service ». Dashes inside a part are escaped.
 */
export function groupApplication(group: string): string | null {
  const parts = /^(?:app-(.+-)?|dbus-.+-)([^-@]+)(?:-[^-]+\.scope|(?:@[^@]*)?\.service)$/.exec(group);
  return parts ? parts[2]!.replace(/\\x([0-9a-f]{2})/g, (_match, code: string) => String.fromCharCode(parseInt(code, 16))) : null;
}

/** The ones that weigh the most, on the processor or in the memory. */
export function heaviestApps(apps: readonly AppUsage[], memoryTotal: number, count: number): AppUsage[] {
  const weight = ({ cpu, memory }: AppUsage) => (cpu ?? 0) + (memoryTotal > 0 ? (memory / memoryTotal) * 100 : 0);
  return [...apps].sort((a, b) => weight(b) - weight(a) || a.name.localeCompare(b.name)).slice(0, count);
}
