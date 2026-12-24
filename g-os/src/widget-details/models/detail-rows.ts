import { formatBytes } from 'gnome-extension-framework/runtime';
import { rateText } from '../../core/models/rate.ts';
import { heaviestApps, type AppUsage } from './app-usage.ts';
import { accessoryKind, isAccessory } from '../../accessories/models/accessory-battery.ts';

/** One part of the details of a widget. Plain data, so that it can be tested with Node. */
export interface DetailRow {
  /** A large ring at the top, a wide value under them, or a line on a card. */
  readonly shape: 'gauge' | 'cell' | 'line';
  readonly key: string;
  /** A symbolic icon of the theme or of g-os, or the desktop file of an application. */
  readonly icon: string;
  readonly label: string;
  /** At the end of the line. */
  readonly value: string;
  /** Under the label, on one or several lines. */
  readonly detail: string;
  /** From 0 to 100, drawn as a ring around the icon; null for none. */
  readonly level: number | null;
  /** What runs out is worth a warning when it is low, what fills up when it is high. */
  readonly warns: 'low' | 'high' | 'never';
  /** The title of the card of the line; empty for the first one. */
  readonly group: string;
}

const row = (key: string, icon: string, label: string, value = '', details: readonly string[] = [], more: Partial<DetailRow> = {}): DetailRow =>
  ({ key, icon, label, value, detail: details.filter(Boolean).join('\n'), shape: 'line', level: null, warns: 'never', group: '', ...more });
/** Something that fills up: a memory, a disk. */
const filling = (level: number, shape: DetailRow['shape']) => ({ level, shape, warns: 'high' }) as const;
const together = (...parts: readonly string[]): string => parts.filter(Boolean).join(' · ');
const size = (bytes: number): string => formatBytes(bytes).replace('.', ',');
const decimal = (value: number, digits: number): string => value.toFixed(digits).replace('.', ',');
const percent = (part: number, total: number): number => (total > 0 ? Math.max(0, Math.min(100, Math.round((part / total) * 100))) : 0);

/** « 2 j 5 h », « 1 h 05 min » or « 35 min ». */
export function durationText(seconds: number): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `${Math.floor(hours / 24)} j ${hours % 24} h`;
  return hours > 0 ? `${hours} h ${String(minutes % 60).padStart(2, '0')} min` : `${minutes} min`;
}

export interface DiskFacts {
  readonly key: string;
  readonly icon: string;
  readonly name: string;
  readonly free: number;
  readonly total: number;
}

function diskRow({ key, icon, name, free, total }: DiskFacts): DetailRow {
  const used = percent(total - free, total);
  return row(key, icon, name, `${used} %`, [`${size(free)} libres sur ${size(total)}`], filling(used, 'line'));
}

/** The disks that have a capacity: some shares do not tell theirs. */
export function diskRows(disks: readonly DiskFacts[]): DetailRow[] {
  const rows = disks.filter(({ total }) => total > 0).map(diskRow);
  return rows.length > 0 ? rows : [row('none', 'drive-harddisk-symbolic', 'Aucun disque')];
}

export interface SystemFacts {
  /** What the computer is: these do not change while the details are open. */
  readonly processor: string;
  readonly cores: number;
  readonly system: string;
  readonly versions: string;
  /** Null until the second reading. */
  readonly cpu: number | null;
  readonly load: number;
  readonly temperature: number | null;
  readonly memoryUsed: number;
  readonly memoryTotal: number;
  readonly swapUsed: number;
  readonly uptime: number;
  readonly disk: { readonly free: number; readonly total: number } | null;
}

/** « Intel Core i5-1240P » for « 12th Gen Intel(R) Core(TM) i5-1240P CPU @ 1.70GHz ». */
export function processorName(cpuinfo: string): string {
  const name = /^model name\s*:\s*(.+)$/m.exec(cpuinfo)?.[1] ?? '';
  return name.replace(/\((R|TM)\)/gi, '').replace(/\s+(CPU\s*)?@.*$/, '').replace(/^\d+\w+ Gen /, '').replace(/\s+/g, ' ').trim();
}

type Usage = Pick<SystemFacts, 'cpu' | 'memoryUsed' | 'memoryTotal'> & Partial<Pick<SystemFacts, 'temperature' | 'disk'>>;

/** The rings of the system: its processor, its memory and, when it is known, its disk. */
export function usageRows({ cpu, temperature = null, memoryUsed, memoryTotal, disk = null }: Usage): DetailRow[] {
  const memory = percent(memoryUsed, memoryTotal);
  const rows = [
    row('cpu', 'cpu-symbolic', 'Processeur', cpu === null ? '…' : `${Math.round(cpu)} %`,
      [temperature === null ? '' : `${Math.round(temperature)} °C`], { shape: 'gauge', level: cpu ?? 0 }),
    row('memory', 'ram-symbolic', 'Mémoire', `${memory} %`, [`${size(memoryUsed)} utilisés`], filling(memory, 'gauge')),
  ];
  if (!disk) return rows;
  const used = percent(disk.total - disk.free, disk.total);
  return [...rows, row('disk', 'drive-harddisk-symbolic', 'Disque', `${used} %`, [`${size(disk.free)} libres`], filling(used, 'gauge'))];
}

export function systemRows(facts: SystemFacts): DetailRow[] {
  const { processor, cores, load, swapUsed } = facts;
  return [...usageRows(facts),
    row('processor', 'cpu-symbolic', processor || 'Processeur', '', [together(`${cores} cœur${cores > 1 ? 's' : ''}`, `Charge ${decimal(load, 2)}`)]),
    row('system', 'computer-symbolic', facts.system, '', [facts.versions, `Allumé depuis ${durationText(facts.uptime)}`,
      swapUsed > 0 ? `${size(swapUsed)} de mémoire sur le disque` : ''])];
}

/** The hottest sensor, or why there is none. */
export function temperatureRows(sensors: readonly { readonly value: number }[], error: string): DetailRow[] {
  if (sensors.length === 0) return error ? [row('temperature', 'temperature-symbolic', 'Température', '', [error])] : [];
  return [row('temperature', 'temperature-symbolic', 'Température', `${Math.round(Math.max(...sensors.map(({ value }) => value)))} °C`)];
}

const APPLICATIONS = 4;

/** The open applications that use the computer the most. */
export function applicationRows(apps: readonly AppUsage[], memoryTotal: number): DetailRow[] {
  return heaviestApps(apps, memoryTotal, APPLICATIONS).map(({ id, name, cpu, memory }) =>
    row(id, id, name, cpu === null ? '…' : `${Math.round(cpu)} %`, [`${size(memory)} de mémoire`], { group: 'Applications gourmandes' }));
}

/** What is read from a device of UPower. */
export interface BatteryFacts {
  readonly path: string;
  readonly kind: number;
  readonly model: string;
  readonly powersComputer: boolean;
  readonly present: boolean;
  readonly percentage: number;
  readonly state: number;
  /** In seconds; 0 when it is not known. */
  readonly timeToEmpty: number;
  readonly timeToFull: number;
  /** In watts. */
  readonly rate: number;
  /** What is left of its first capacity, from 0 to 100; 0 when it is not known. */
  readonly health: number;
}

/** The kind of a battery, for UPower: the others are the mains, a screen… */
const BATTERY = 2;
const STATES: Readonly<Record<number, string>> = {
  1: 'En charge', 2: 'Sur batterie', 3: 'Vide', 4: 'Charge complète', 5: 'Charge en attente', 6: 'Sur batterie',
};

/** Each battery of the computer, then each one of the accessories. */
export function batteryRows(devices: readonly BatteryFacts[]): DetailRow[] {
  const rows = devices
    .filter(({ path, kind, powersComputer, present }) => present && !path.endsWith('/DisplayDevice')
      && (powersComputer ? kind === BATTERY : isAccessory(kind, false)))
    .sort((a, b) => Number(b.powersComputer) - Number(a.powersComputer) || a.model.localeCompare(b.model))
    .map((device) => {
      const [name, icon] = device.powersComputer ? ['Ordinateur', 'computer-symbolic'] : accessoryKind(device.kind);
      const label = device.powersComputer ? name : device.model.trim() || name;
      const left = device.state === 1 && device.timeToFull > 0 ? `pleine dans ${durationText(device.timeToFull)}`
        : device.state === 2 && device.timeToEmpty > 0 ? `encore ${durationText(device.timeToEmpty)}` : '';
      const level = Math.max(0, Math.min(100, Math.round(device.percentage)));
      return row(device.path, icon, label, `${level} %`, [
        together(label === name ? '' : name, STATES[device.state] ?? '', left),
        together(device.rate > 0 ? `${decimal(device.rate, 1)} W` : '',
          device.powersComputer && device.health > 0 ? `Santé ${Math.round(device.health)} %` : ''),
      ], { level, warns: device.state === 1 ? 'never' : 'low' });
    });
  return rows.length > 0 ? rows : [row('none', 'battery-missing-symbolic', 'Aucune batterie')];
}

export interface ConnectionFacts {
  readonly key: string;
  readonly name: string;
  /** As NetworkManager names it. */
  readonly type: string;
  readonly interface: string;
  readonly address: string;
  /** Of the Wi-Fi, from 0 to 100; null for the others. */
  readonly strength: number | null;
}

export interface TrafficFacts {
  /** Since the computer was started. */
  readonly received: number;
  readonly sent: number;
  /** By second; null until the second reading. */
  readonly down: number | null;
  readonly up: number | null;
}

/** [name, icon] by type of connection; the other types are the ones of virtual machines, containers… */
const CONNECTIONS: Readonly<Record<string, readonly [string, string]>> = {
  '802-11-wireless': ['Wi-Fi', 'network-wireless-symbolic'],
  '802-3-ethernet': ['Filaire', 'network-wired-symbolic'],
  gsm: ['Mobile', 'network-cellular-symbolic'],
  vpn: ['VPN', 'network-vpn-symbolic'],
  wireguard: ['VPN', 'network-vpn-symbolic'],
};

export function networkRows(connections: readonly ConnectionFacts[], traffic: TrafficFacts | null): DetailRow[] {
  const rows = connections.filter(({ type }) => type in CONNECTIONS).map((connection) => {
    const [type, icon] = CONNECTIONS[connection.type]!;
    return row(connection.key, icon, connection.name, connection.strength === null ? '' : `${connection.strength} %`,
      [together(type, connection.interface), connection.address]);
  });
  if (!traffic) return rows.length > 0 ? rows : [row('none', 'network-offline-symbolic', 'Hors ligne')];
  const rate = (value: number | null) => (value === null ? '…' : rateText(value));
  return [...rows,
    row('down', 'go-down-symbolic', 'Réception', rate(traffic.down), [`${size(traffic.received)} au total`], { shape: 'cell' }),
    row('up', 'go-up-symbolic', 'Envoi', rate(traffic.up), [`${size(traffic.sent)} au total`], { shape: 'cell' })];
}
