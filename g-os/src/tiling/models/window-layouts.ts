import type { Rect } from './tiles.ts';

/** The saved layouts of windows. Plain data, so it can be tested with Node. */

export interface LayoutWindow {
  /** The desktop file of the application. */
  readonly app: string;
  /** Tells the windows of an application apart; empty when it has only one in the layout. */
  readonly title: string;
  /** The screen, among those of the layout. */
  readonly screen: number;
  readonly maximized: boolean;
  /** The zone, in cells of the grid; null for a window placed freely. */
  readonly zone: Rect | null;
  /** The place on the screen, in fractions of its free area. */
  readonly frame: Rect;
}

export interface LayoutScreen {
  readonly id: string;
  readonly name: string;
}

export interface WindowLayout {
  readonly name: string;
  /** The screens that open the layout when they are the ones in use; empty when it is only opened by hand. */
  readonly auto: readonly LayoutScreen[];
  /** Whether it opens with the session. */
  readonly startup: boolean;
  /** The workspace it opens on, from 1; 0 for the one in use. */
  readonly workspace: number;
  /** The screens the windows are on, from left to right. */
  readonly screens: readonly string[];
  /** From the lowest to the highest. */
  readonly windows: readonly LayoutWindow[];
}

const MAX_NAME = 60;
/** The workspaces a layout can have. */
const WORKSPACES = 6;
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isRect = (value: unknown): value is Rect => isRecord(value) && [value.x, value.y, value.width, value.height].every(Number.isFinite)
  && (value.width as number) > 0 && (value.height as number) > 0;

function isWindow(value: unknown, screens: number): value is LayoutWindow {
  return isRecord(value) && typeof value.app === 'string' && value.app !== '' && typeof value.title === 'string' && typeof value.maximized === 'boolean'
    && Number.isInteger(value.screen) && (value.screen as number) >= 0 && (value.screen as number) < screens
    && (value.zone === null || isRect(value.zone)) && isRect(value.frame);
}

const isScreen = (value: unknown): value is LayoutScreen => isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string';

function isLayout(value: unknown): value is WindowLayout {
  return isRecord(value) && typeof value.name === 'string' && Array.isArray(value.screens) && value.screens.every((id) => typeof id === 'string')
    && Array.isArray(value.windows) && value.windows.length > 0 && value.windows.every((window) => isWindow(window, (value.screens as string[]).length))
    && Array.isArray(value.auto) && value.auto.every(isScreen) && typeof value.startup === 'boolean'
    && Number.isInteger(value.workspace) && (value.workspace as number) >= 0 && (value.workspace as number) <= WORKSPACES;
}

/** The layouts of the settings; those that cannot be read are left out. The first ones were only opened by hand. */
export function readLayouts(text: string): WindowLayout[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value)
      ? value.map((layout) => isRecord(layout) ? { auto: [], startup: false, workspace: 0, ...layout } : layout).filter(isLayout) : [];
  } catch {
    return [];
  }
}

const key = (name: string): string => name.toLocaleLowerCase();

/** Adds a layout at the end, or in the place of the one that has its name, which still opens at the same times and place. */
export function withLayout(layouts: readonly WindowLayout[], layout: WindowLayout): WindowLayout[] {
  const same = ({ name }: WindowLayout) => key(name) === key(layout.name);
  return layouts.some(same) ? layouts.map((other) => same(other) ? { ...layout, auto: other.auto, startup: other.startup, workspace: other.workspace } : other) : [...layouts, layout];
}

/** Stands for a set of screens, whatever their order. */
export const screensKey = (screens: readonly LayoutScreen[]): string => screens.map(({ id }) => id).sort().join('|');

const sameScreens = (a: readonly LayoutScreen[], b: readonly LayoutScreen[]): boolean => screensKey(a) === screensKey(b);
const byWorkspace = (a: WindowLayout, b: WindowLayout): number => a.workspace - b.workspace;

/** The layouts to open when these screens are the ones in use, by workspace. */
export const layoutsFor = (layouts: readonly WindowLayout[], screens: readonly LayoutScreen[]): WindowLayout[] =>
  layouts.filter(({ auto }) => auto.length > 0 && sameScreens(auto, screens)).sort(byWorkspace);

/** The layouts to open with the session: for each workspace, the one made for the screens in use, or else one made for none in particular. */
export function startupLayouts(layouts: readonly WindowLayout[], screens: readonly LayoutScreen[]): WindowLayout[] {
  const wanted = layouts.filter(({ startup }) => startup);
  const made = layoutsFor(wanted, screens);
  const others = wanted.filter((layout, index) => layout.auto.length === 0 && !made.some(({ workspace }) => workspace === layout.workspace)
    && !wanted.slice(0, index).some((other) => collide(other, layout)));
  return [...made, ...others].sort(byWorkspace);
}

/** Whether two layouts would open at the same time on the same workspace. */
const collide = (a: WindowLayout, b: WindowLayout): boolean =>
  a.workspace === b.workspace && sameScreens(a.auto, b.auto) && (a.auto.length > 0 || (a.startup && b.startup));

/** Changes when a layout opens: it takes the place of the one that did then. */
function changed(layouts: readonly WindowLayout[], layout: WindowLayout, change: Partial<WindowLayout>): WindowLayout[] {
  const next = { ...layout, ...change };
  return layouts.map((other) => {
    if (other === layout) return next;
    return collide(other, next) ? { ...other, startup: other.startup && !next.startup, auto: [] } : other;
  });
}

/** Makes a layout open with these screens, or only by hand if it already did. */
export const toggleAuto = (layouts: readonly WindowLayout[], layout: WindowLayout, screens: readonly LayoutScreen[]): WindowLayout[] =>
  changed(layouts, layout, { auto: layout.auto.length > 0 && sameScreens(layout.auto, screens) ? [] : screens.map(({ id, name }) => ({ id, name })) });

/** Makes a layout open with the session, or no longer. */
export const toggleStartup = (layouts: readonly WindowLayout[], layout: WindowLayout): WindowLayout[] =>
  changed(layouts, layout, { startup: !layout.startup });

/** Gives a layout the next workspace: the one in use, then the first, the second… Those of the layouts it opens with are skipped. */
export function turnWorkspace(layouts: readonly WindowLayout[], layout: WindowLayout): WindowLayout[] {
  const turned = Array.from({ length: WORKSPACES }, (_, step) => ({ ...layout, workspace: (layout.workspace + step + 1) % (WORKSPACES + 1) }));
  const next = turned.find((moved) => !layouts.some((other) => other !== layout && collide(other, moved))) ?? layout;
  return layouts.map((other) => other === layout ? next : other);
}

/** Where and when a layout opens, in words. */
export function autoText({ auto, startup, workspace }: WindowLayout): string {
  const screens = auto.map(({ name }) => name).join(' + ');
  const when = startup ? `Au démarrage${screens && ` et avec : ${screens}`}` : screens && `Automatique : ${screens}`;
  const text = [workspace > 0 && `Espace ${workspace}`, when].filter(Boolean).join(' · ');
  return text || 'Ouverte à la demande';
}

/** The name typed by the user, or one made of the applications: "Firefox, Terminal et 2 autres". */
export function layoutName(typed: string, apps: readonly string[]): string {
  const name = typed.trim().replace(/\s+/g, ' ');
  if (name) return name.slice(0, MAX_NAME);
  const names = [...new Set(apps)];
  if (names.length <= 1) return names[0] ?? '';
  const last = names.length > 3 ? `${names.length - 2} autres` : names.at(-1)!;
  return `${names.slice(0, names.length > 3 ? 2 : -1).join(', ')} et ${last}`;
}

/** Below this part of its surface, a window is only what shows behind the others. */
const SEEN = 0.15;

/** The windows that can be seen, among some given from the lowest to the highest. */
export function seenWindows<Item extends { readonly frame: Rect }>(windows: readonly Item[]): Item[] {
  return windows.filter(({ frame }, index) => {
    const above = windows.slice(index + 1).map((other) => other.frame);
    const cuts = (start: number, end: number, edges: number[]) =>
      [...new Set([start, end, ...edges.filter((edge) => edge > start && edge < end)])].sort((a, b) => a - b);
    const xs = cuts(frame.x, frame.x + frame.width, above.flatMap(({ x, width }) => [x, x + width]));
    const ys = cuts(frame.y, frame.y + frame.height, above.flatMap(({ y, height }) => [y, y + height]));
    let seen = 0;
    for (let i = 1; i < xs.length; i++) {
      for (let j = 1; j < ys.length; j++) {
        const [x, y] = [(xs[i - 1]! + xs[i]!) / 2, (ys[j - 1]! + ys[j]!) / 2];
        const hidden = above.some((other) => x > other.x && x < other.x + other.width && y > other.y && y < other.y + other.height);
        if (!hidden) seen += (xs[i]! - xs[i - 1]!) * (ys[j]! - ys[j - 1]!);
      }
    }
    return seen >= frame.width * frame.height * SEEN;
  });
}

/**
 * The open window that takes each place of a layout, or null for one to open. The same title comes first, then the
 * windows of the application in the order given.
 */
export function matchWindows<Item extends { readonly app: string; readonly title: string }>(
  wanted: readonly LayoutWindow[], open: readonly Item[],
): (Item | null)[] {
  const free = [...open];
  const take = (test: (item: Item) => boolean): Item | null => {
    const index = free.findIndex(test);
    return index < 0 ? null : free.splice(index, 1)[0]!;
  };
  const found = wanted.map(({ app, title }) => title ? take((item) => item.app === app && item.title === title) : null);
  return found.map((item, index) => item ?? take(({ app }) => app === wanted[index]!.app));
}

export const toFraction = (frame: Rect, area: Rect): Rect => ({
  x: (frame.x - area.x) / area.width, y: (frame.y - area.y) / area.height, width: frame.width / area.width, height: frame.height / area.height,
});

export const fromFraction = (frame: Rect, area: Rect): Rect => ({
  x: area.x + Math.round(frame.x * area.width), y: area.y + Math.round(frame.y * area.height),
  width: Math.round(frame.width * area.width), height: Math.round(frame.height * area.height),
});

const WHOLE: Rect = { x: 0, y: 0, width: 1, height: 1 };
/** Between two screens, and around each window, in the picture of a layout. */
const SCREEN_SPACE = 6;
const WINDOW_SPACE = 1;

/** The screens and the windows of a layout, drawn in a picture of this size: the screens share its width. */
export function layoutPicture({ screens, windows }: WindowLayout, width: number, height: number): { screens: Rect[]; windows: Rect[] } {
  const each = (width - SCREEN_SPACE * (screens.length - 1)) / screens.length;
  const areas = screens.map((_, index) => ({ x: Math.round(index * (each + SCREEN_SPACE)), y: 0, width: Math.round(each), height }));
  return {
    screens: areas,
    windows: windows.map(({ screen, maximized, frame }) => {
      const area = areas[screen]!;
      const box = fromFraction(maximized ? WHOLE : frame, area);
      // A window can go past the edges of its screen.
      const [left, top] = [Math.max(area.x, box.x), Math.max(area.y, box.y)];
      const right = Math.min(area.x + area.width, box.x + box.width);
      const bottom = Math.min(area.y + area.height, box.y + box.height);
      return {
        x: left + WINDOW_SPACE, y: top + WINDOW_SPACE,
        width: Math.max(1, right - left - 2 * WINDOW_SPACE), height: Math.max(1, bottom - top - 2 * WINDOW_SPACE),
      };
    }),
  };
}
