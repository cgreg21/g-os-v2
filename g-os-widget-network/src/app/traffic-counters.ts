/**
 * Reads the byte counters of the active interfaces from /proc/net/dev. Same logic as the gef runtime's
 * readTrafficCounters, with the file reader injected so it can be tested with Node.
 */

export interface TrafficCounters {
  /** Total bytes received and sent since boot, over the active interfaces. */
  readonly rx: number;
  readonly tx: number;
  /** The active interfaces, sorted and comma-separated: a change means the route moved. */
  readonly interfaces: string;
}

/** The part of GLib used to read files; `file_get_contents` returns `[ok, bytes]` as in GJS. */
export interface FileReader {
  file_get_contents(path: string): [boolean, Uint8Array] | [boolean, Uint8Array, unknown];
}

function readText(reader: FileReader, path: string): string | null {
  try {
    const [ok, contents] = reader.file_get_contents(path);
    return ok ? new TextDecoder().decode(contents) : null;
  }
  catch {
    return null;
  }
}

/** Interfaces whose operstate is up, without the loopback and the virtual ones. */
export function activeInterfaces(reader: FileReader): Set<string> {
  const interfaces = new Set<string>();
  const devices = readText(reader, '/proc/net/dev');
  if (!devices) return interfaces;
  for (const line of devices.split('\n').slice(2)) {
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const name = line.slice(0, separator).trim();
    if (!name || /^(lo|veth|docker|br-|virbr|tun|tap|wg|vnet)/.test(name)) continue;
    if (readText(reader, `/sys/class/net/${name}/operstate`)?.trim() === 'up') interfaces.add(name);
  }
  return interfaces;
}

export function readTrafficCounters(reader: FileReader): TrafficCounters | null {
  const active = activeInterfaces(reader);
  if (!active.size) return null;
  const source = readText(reader, '/proc/net/dev');
  if (!source) return null;
  let rx = 0;
  let tx = 0;
  for (const line of source.split('\n').slice(2)) {
    const separator = line.indexOf(':');
    if (separator < 0) continue;
    const name = line.slice(0, separator).trim();
    if (!active.has(name)) continue;
    const values = line.slice(separator + 1).trim().split(/\s+/).map(Number);
    rx += values[0] || 0;
    tx += values[8] || 0;
  }
  return { rx, tx, interfaces: [...active].sort().join(',') };
}
