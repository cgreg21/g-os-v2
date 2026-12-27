/** What the bar shows when its items do not all fit: a screen that has turned, or whose scale is larger, has less room. */

export interface BarItem {
  readonly id: string;
  /** Width it wants, in pixels: 0 for an indicator of the Shell with nothing to say, which still takes a space. */
  readonly width: number;
}

export interface BarContent {
  /** Width for the items, and space between two of them. */
  readonly room: number;
  readonly spacing: number;
  /** The items that have something to show, in the order of the bar, without the arrow. */
  readonly items: readonly BarItem[];
  readonly arrowWidth: number;
  /** Items the user folds behind the arrow, and whether they are folded now. */
  readonly chosen: ReadonlySet<string>;
  readonly folded: boolean;
  /** Width of each menu of the global menu, and of the button that holds those that do not fit. */
  readonly menus: readonly number[];
  readonly moreWidth: number;
  /** The layout is being edited: the arrow stays in reach even if it folds nothing yet. */
  readonly keepArrow?: boolean;
}

export interface BarRoom {
  /** Items without a place, besides those the user has folded. */
  readonly crowded: readonly string[];
  /** Items folded with those of the user, because the bar is too narrow for them: the arrow shows them. */
  readonly folding: readonly string[];
  /** Width of the application title, null for the one it wants. */
  readonly title: number | null;
  /** Menus that keep their button, null for all. */
  readonly menus: number | null;
  readonly arrow: boolean;
}

export const TITLE = 'application';
export const MENU = 'global-menu';
/** A title narrower than this says nothing. */
const SMALLEST_TITLE = 72;
/** The title does not follow each pixel. */
const TITLE_STEP = 8;
/** What has lost its place comes back once there is this much more room: a figure that changes does not make it blink. */
const MARGIN = 12;

/** The first ones keep their place the longest; the others are between the two lists. */
const FIRST = ['launcher', 'screen-recording', 'screen-sharing', 'microphone', MENU, 'clock', 'battery', 'wifi', 'sound', 'timer',
  'notifications', 'session', 'bluetooth', 'vpn', 'dnd'];
const LAST = ['tray', 'background', 'widget', 'search', 'preferences'];

function rank(id: string): number {
  const first = FIRST.indexOf(id);
  if (first >= 0) return first;
  const last = LAST.findIndex((kind) => id === kind || id.startsWith(`${kind}-`));
  return FIRST.length + 1 + last;
}

const byRank = (items: readonly BarItem[]): BarItem[] => [...items].sort((one, other) => rank(one.id) - rank(other.id));

/** The items that get a place, taken in the given order, and the room left. The menus only ask for their "more" button. */
function choose(items: readonly BarItem[], room: number, content: BarContent, missing: readonly string[] = []): { kept: Set<string>; left: number } {
  const kept = new Set<string>();
  let left = room;
  for (const { id, width } of items) {
    const cost = (id === MENU ? Math.min(width, content.moreWidth) : width) + content.spacing;
    if (cost + (missing.includes(id) ? MARGIN : 0) > left) continue;
    kept.add(id);
    left -= cost;
  }
  return { kept, left };
}

/** How many menus keep their button in `room`, the "more" button included. */
function menusIn(room: number, { menus, moreWidth, spacing }: BarContent, before: BarRoom | null): number | null {
  const all = menus.reduce((sum, width) => sum + width + spacing, -spacing);
  if (all + (before && before.menus !== null ? MARGIN : 0) <= room) return null;
  let left = room - moreWidth;
  let count = 0;
  for (const width of menus) {
    left -= width + spacing;
    if (left < (before && before.menus !== null && count >= before.menus ? MARGIN : 0)) break;
    count++;
  }
  return Math.min(count, menus.length - 1);
}

/**
 * Shares the bar. The menus go first into one button, then the title gets shorter and leaves; then items leave, the least
 * useful first. Once unfolded, the arrow shows what was hidden instead of the rest: each item can be reached.
 * `before` is what the bar shows now, if nothing else than widths has changed since.
 */
export function shareBar(content: BarContent, before: BarRoom | null = null): BarRoom {
  const { items, chosen, folded, spacing, arrowWidth } = content;
  const some = Boolean(content.keepArrow) || items.some(({ id, width }) => width > 0 && chosen.has(id));
  const main = items.filter(({ id }) => !chosen.has(id));
  const tight = Boolean(before && (before.crowded.length || before.title !== null || before.menus !== null));
  // One more space for the empty zones of the bar.
  const room = content.room - spacing;
  const wanted = (folded ? main : items).reduce((sum, { width }) => sum + width + spacing, some ? arrowWidth + spacing : 0);
  if (wanted + (tight ? MARGIN : 0) <= room) return { crowded: [], folding: [], title: null, menus: null, arrow: some };

  const withoutTitle = byRank(main.filter(({ id }) => id !== TITLE));
  let arrow = some;
  let page = choose(withoutTitle, arrow ? room - arrowWidth - spacing : room, content, before?.folding);
  if (page.kept.size < withoutTitle.length && !arrow) {
    arrow = true;
    page = choose(withoutTitle, room - arrowWidth - spacing, content, before?.folding);
  }
  const folding = withoutTitle.filter(({ id }) => id !== MENU && !page.kept.has(id)).map(({ id }) => id);
  if (!folded) {
    const hidden = (id: string) => chosen.has(id) || folding.includes(id);
    const others = byRank(items.filter(({ id }) => id !== TITLE));
    const launcher = others.filter(({ id }) => id === 'launcher');
    const rest = others.filter(({ id }) => id !== 'launcher');
    const menu = rest.filter(({ id }) => id === MENU && !hidden(id));
    const usual = rest.filter(({ id }) => id !== MENU && !hidden(id));
    page = choose([...launcher, ...rest.filter(({ id }) => hidden(id)), ...usual, ...menu], arrow ? room - arrowWidth - spacing : room, content, before?.crowded);
  }

  let { left } = page;
  let title: number | null = null;
  const name = (folded ? main : items).find(({ id }) => id === TITLE);
  if (name) {
    const short = Math.floor((left - spacing) / TITLE_STEP) * TITLE_STEP;
    const needed = Math.min(name.width, SMALLEST_TITLE) + (before?.crowded.includes(TITLE) ? MARGIN : 0);
    if (name.width <= left - spacing) {
      page.kept.add(TITLE);
      left -= name.width + spacing;
    } else if (short >= needed) {
      page.kept.add(TITLE);
      title = short;
      left -= short + spacing;
    }
  }
  const menuWidth = items.find(({ id }) => id === MENU)?.width ?? 0;
  const menus = page.kept.has(MENU) ? menusIn(left + Math.min(menuWidth, content.moreWidth), content, before) : null;
  const crowded = (folded ? main : items).filter(({ id }) => !page.kept.has(id)).map(({ id }) => id);
  return { crowded, folding, title, menus, arrow };
}
