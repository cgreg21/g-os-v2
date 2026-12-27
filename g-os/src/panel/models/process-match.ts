/** The Flatpak instance of a process, from its `/proc/<pid>/cgroup`; empty outside Flatpak. */
export const flatpakScope = (cgroup: string): string => /\/(app-flatpak-[^/\n]+\.scope)/.exec(cgroup)?.[1] ?? '';

export interface ProcessIdentity {
  readonly pid: number;
  readonly scope: string;
}

/** The bus of a Flatpak application goes through a proxy: another process, but in the same scope. */
export const sameApplication = (a: ProcessIdentity, b: ProcessIdentity): boolean =>
  a.pid > 0 && a.pid === b.pid || a.scope !== '' && a.scope === b.scope;

/**
 * The menu of a Wayland window among those its application registered: Qt numbers its windows from 1, so the
 * n-th window has the n-th menu. When the counts differ, the last menu registered is the best guess.
 */
export function pickMenu<T extends { windowId: number }>(menus: readonly T[], position: number, windows: number): T | null {
  const sorted = [...menus].sort((a, b) => a.windowId - b.windowId);
  return (sorted.length === windows ? sorted[position] : sorted.at(-1)) ?? null;
}
