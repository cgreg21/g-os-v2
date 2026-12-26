import { clamp } from 'gnome-extension-framework/runtime';

/** What `GetCurrentState` of Mutter answers, unpacked. */
export interface MonitorsState {
  readonly serial: number;
  readonly monitors: any[];
  readonly logicalMonitors: any[];
  readonly properties: any;
}

export interface MonitorsPayload {
  readonly serial: number;
  readonly logicalMonitors: any[];
  readonly properties: { layout?: number };
}

/** Mutter lays the screens out in logical pixels (1), so that their scale counts, or in physical ones (2). */
const LOGICAL_LAYOUT = 1;

export function currentLogicalMonitor(state: any, connector: string): any | null {
  return state?.logicalMonitors?.find((logical: any[]) => (logical[5] ?? []).some((monitor: any[]) => monitor[0] === connector)) ?? null;
}

/** The current mode of a screen: its name, its width, its height… */
export function currentMode(state: any, connector: string): any[] | null {
  const monitor = state?.monitors?.find((candidate: any[]) => candidate?.[0]?.[0] === connector);
  return monitor?.[1]?.find((mode: any[]) => mode[6]?.['is-current']) ?? null;
}

/** Whether a screen is the one of the computer itself. */
export function isBuiltIn(state: any, connector: string): boolean {
  return state?.monitors?.find((monitor: any[]) => monitor?.[0]?.[0] === connector)?.[2]?.['is-builtin'] === true;
}

/**
 * What `ApplyMonitorsConfig` takes to change the scale or the transform of some screens. The others keep theirs, and
 * the screens that touch each other still do. Null when the state does not describe the screens well enough.
 */
export function monitorsPayload(state: any, change: (logical: any[]) => { scale?: number; transform?: number }): MonitorsPayload | null {
  const before: any[][] = state?.logicalMonitors ?? [];
  const after = before.map((logical) => {
    const { scale = Number(logical[2]), transform = logical[3] } = change(logical);
    const monitors = (logical[5] ?? []).map(([connector]: any[]) => [connector, currentMode(state, connector)?.[0], {}]);
    return [logical[0], logical[1], scale, transform, logical[4], monitors];
  });
  if (!after.length || after.some((logical) => !logical[5].length || logical[5].some((monitor: any[]) => !monitor[1]))) return null;
  const layout = state.properties?.['layout-mode'];
  if (after.length > 1) {
    const sizeOf = ([, , scale, transform, , [[connector]]]: any[]) => {
      const [, width, height] = currentMode(state, connector)!;
      const ratio = layout === LOGICAL_LAYOUT ? scale : 1;
      const [across, down] = transform % 2 ? [height, width] : [width, height];
      return { width: Math.round(across / ratio), height: Math.round(down / ratio) };
    };
    if (!keepTouching(before, after, before.map(sizeOf), after.map(sizeOf))) return null;
  }
  return { serial: Number(state.serial), logicalMonitors: after, properties: layout === undefined ? {} : { layout } };
}

interface Size { width: number; height: number }

/** Moves the screens of `after` so that those that touched each other still do. False when one touched no other. */
function keepTouching(before: any[][], after: any[][], oldSizes: Size[], sizes: Size[]): boolean {
  const placed = new Set([Math.max(0, after.findIndex((logical) => logical[4]))]);
  // A set also visits what is added to it on the way.
  for (const index of placed) {
    const [old, next, oldSize, size] = [before[index], after[index], oldSizes[index], sizes[index]];
    before.forEach((other, otherIndex) => {
      if (placed.has(otherIndex)) return;
      const [target, otherOld, otherSize] = [after[otherIndex], oldSizes[otherIndex], sizes[otherIndex]];
      const sideBySide = old[1] < other[1] + otherOld.height && other[1] < old[1] + oldSize.height;
      const stacked = old[0] < other[0] + otherOld.width && other[0] < old[0] + oldSize.width;
      if (sideBySide && (other[0] === old[0] + oldSize.width || old[0] === other[0] + otherOld.width)) {
        target[0] = other[0] > old[0] ? next[0] + size.width : next[0] - otherSize.width;
        target[1] = next[1] + clamp(other[1] - old[1], 1 - otherSize.height, size.height - 1);
      } else if (stacked && (other[1] === old[1] + oldSize.height || old[1] === other[1] + otherOld.height)) {
        target[1] = other[1] > old[1] ? next[1] + size.height : next[1] - otherSize.height;
        target[0] = next[0] + clamp(other[0] - old[0], 1 - otherSize.width, size.width - 1);
      } else {
        return;
      }
      placed.add(otherIndex);
    });
  }
  if (placed.size !== after.length) return false;
  const [left, top] = [0, 1].map((axis) => Math.min(...after.map((logical) => logical[axis])));
  for (const logical of after) {
    logical[0] -= left;
    logical[1] -= top;
  }
  return true;
}
