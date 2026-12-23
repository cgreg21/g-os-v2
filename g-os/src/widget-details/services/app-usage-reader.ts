import GLib from 'gi://GLib';
import { lookupApp } from '../../core/services/apps.ts';
import { groupApplication, type AppUsage } from '../models/app-usage.ts';
import { readText } from './read-text.ts';

/** The control groups of the applications of the session: systemd gives one to each application GNOME opens. */
function applicationsFolder(): string | null {
  const session = /^0::(\/.*\/user@\d+\.service)\//m.exec(readText('/proc/self/cgroup'))?.[1];
  return session ? `/sys/fs/cgroup${session}/app.slice` : null;
}

function groupsIn(folder: string): string[] {
  const groups: string[] = [];
  try {
    const directory = GLib.Dir.open(folder, 0);
    for (let name = directory.read_name(); name !== null; name = directory.read_name()) {
      if (name.endsWith('.slice')) groups.push(...groupsIn(`${folder}/${name}`));
      else if (/\.(scope|service)$/.test(name)) groups.push(`${folder}/${name}`);
    }
    directory.close();
  } catch { /* Its last application has just been closed. */ }
  return groups;
}

const counter = (path: string, name: string): number => Number(new RegExp(`^${name} (\\d+)`, 'm').exec(readText(path))?.[1] ?? 0);

/** Reads what each open application uses. The processor is compared with the previous reading. */
export function createAppUsageReader(): () => AppUsage[] {
  const root = applicationsFolder();
  const cores = GLib.get_num_processors();
  let before: ReadonlyMap<string, number> | null = null;
  let time = 0;
  return () => {
    const now = GLib.get_monotonic_time();
    const times = new Map<string, number>();
    const apps = new Map<string, { name: string; time: number; memory: number }>();
    for (const group of root ? groupsIn(root) : []) {
      const id = groupApplication(group.slice(group.lastIndexOf('/') + 1));
      const app = id ? lookupApp(`${id}.desktop`) : null;
      if (!app || !app.get_app_info()?.should_show()) continue;
      const used = counter(`${group}/cpu.stat`, 'usage_usec');
      times.set(group, used);
      const total = apps.get(app.get_id()) ?? { name: app.get_name(), time: 0, memory: 0 };
      total.time += Math.max(0, used - (before?.get(group) ?? 0));
      total.memory += counter(`${group}/memory.stat`, 'anon');
      apps.set(app.get_id(), total);
    }
    const share = (used: number) => (before && now > time ? Math.min(100, (used / (now - time) / cores) * 100) : null);
    const usages = [...apps].map(([id, app]) => ({ id, name: app.name, cpu: share(app.time), memory: app.memory }));
    before = times;
    time = now;
    return usages;
  };
}
