import { GOS_WIDGET_PACKAGE_LIMITS, clamp, type GosWidgetConfigValue } from 'gnome-extension-framework/runtime';
import { LAUNCHERS_LENGTH } from '../../common/models/launchers.ts';
import { WIDGET_TARGETS, type WidgetTarget } from './targets.ts';
import { anchorFraction, isAnchor, storedAnchorPoint, type Anchor } from './desktop-geometry.ts';

/** Default size of a desktop grid cell, in logical pixels (setting `widget-grid-size`). */
export const WIDGET_GRID_SIZE = 32;
/** The width of the view of a widget in a menu of the bar or of the Dock, unless it needs more. */
export const WIDGET_PANEL_WIDTH = 288;

/** Fields g-os adds to every widget for its card appearance. A package cannot declare these keys. */
export const WIDGET_APPEARANCE_FIELDS: readonly ConfigurationField[] = [
  { key: 'background-style', title: 'Fond', type: 'select', choices: ['theme', 'transparent', 'custom'],
    labels: ['Thème', 'Transparent', 'Personnalisé'], default: 'theme', section: 'appearance', group: 'Fond, couleurs et ombres' },
  { key: 'background-color', title: 'Couleur du fond', type: 'color', default: '#3978c880', section: 'appearance', group: 'Fond, couleurs et ombres',
    when: { 'background-style': 'custom' } },
  { key: 'adaptive-colors', title: 'Couleurs des textes et des icônes', subtitle: 'Elles peuvent suivre la partie du fond d’écran située sous le widget.',
    type: 'select', choices: ['Choisies', 'Contraste', 'Teintes'],
    labels: ['Celles du widget', 'Claires ou sombres selon le fond d’écran', 'Teintes du fond d’écran'], default: 'Choisies',
    section: 'appearance', group: 'Fond, couleurs et ombres', targets: ['desktop'] },
  { key: 'border', title: 'Bordure du cadre', type: 'switch', default: true, section: 'appearance', group: 'Fond, couleurs et ombres', targets: ['desktop'] },
  { key: 'shadow', title: 'Ombre du widget', type: 'select', choices: ['none', 'soft', 'strong'],
    labels: ['Aucune', 'Douce', 'Marquée'], default: 'soft', section: 'appearance', group: 'Fond, couleurs et ombres' },
  { key: 'text-shadow', title: 'Ombre sous les textes', type: 'switch', default: false, section: 'appearance', group: 'Fond, couleurs et ombres' },
  { key: 'icon-shadow', title: 'Ombre sous les icônes', type: 'switch', default: false, section: 'appearance', group: 'Fond, couleurs et ombres' },
];

/** The fields that have an effect on a surface: those of the widget, then those of g-os. */
export function widgetFields(manifest: { readonly configuration?: readonly ConfigurationField[]; readonly border?: boolean } | undefined,
  target: WidgetTarget): ConfigurationField[] {
  return [...manifest?.configuration ?? [], ...WIDGET_APPEARANCE_FIELDS]
    .filter(({ key, targets }) => (targets?.includes(target) ?? true) && (key !== 'border' || manifest?.border !== false));
}

/** What has to be known to draw the card of a widget. */
interface ThemeCard { readonly themeCard?: Readonly<Record<string, GosWidgetConfigValue>> }

/** Leaves out the card of a widget that draws its own background with these options, unless the user asked for one. */
export function withThemeCard<T extends Readonly<Record<string, unknown>>>(manifest: ThemeCard | undefined, config: T): T {
  const wanted = Object.entries(manifest?.themeCard ?? {}).every(([key, value]) => config[key] === value);
  return wanted || config['background-style'] !== 'theme' ? config : { ...config, 'background-style': 'transparent', border: false, shadow: 'none' };
}

/** The tab of a field in the configuration window. */
export type FieldSection = 'content' | 'appearance';

export interface ConfigurationField {
  readonly key: string;
  readonly title: string;
  readonly type: 'switch' | 'number' | 'text' | 'font' | 'select' | 'color';
  readonly default?: GosWidgetConfigValue;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly choices?: readonly string[];
  /** The text shown for each choice; the choices themselves when absent. */
  readonly labels?: readonly string[];
  /** A picture for each choice, in the package of the widget: the preferences show them instead of a list. */
  readonly pictures?: readonly string[];
  /** Where the preferences show the field (docs/widget-contract.md). All optional. */
  readonly section?: FieldSection;
  readonly group?: string;
  /** The folded block that holds the field. */
  readonly block?: string;
  readonly subtitle?: string;
  /** The surfaces where the field has an effect; all of them when absent. */
  readonly targets?: readonly WidgetTarget[];
  /** The field has an effect only when the others have these values, as `{"show-date": true}`, or one of several. */
  readonly when?: Readonly<Record<string, GosWidgetConfigValue | readonly GosWidgetConfigValue[]>>;
  /** What edits a text in the preferences, in place of an entry: `launchers`, for a list of things to open. */
  readonly editor?: 'launchers';
}

/**
 * One widget placed on the desktop of a monitor or in the Dock, as stored in the `widget-instances` setting
 * (same format as g-os 1). Positions and sizes are in grid cells.
 */
export interface WidgetInstance {
  readonly id: string;
  readonly widget: string;
  readonly target: WidgetTarget;
  /** Monitor id (connector or `monitor-<index>`) on the desktop and in the top bar, `*` in the Dock. */
  readonly monitor: string;
  /** Grid cell of the anchor point (the top-left corner unless `anchor` says otherwise). */
  readonly column: number;
  readonly row: number;
  /** Point of the widget that `column`/`row` measure from. Default `tl`, the top-left corner. */
  readonly anchor?: Anchor;
  /** Pixels between the anchor point and its grid cell, set when the anchor is snapped to a centre line. */
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly columns: number;
  readonly rows: number;
  readonly locked: boolean;
  readonly foreground: boolean;
  readonly enabled: boolean;
  /** Dock format: 0 large, 1 square (1x1). */
  readonly dockSize: 0 | 1;
  /** The stack of a desktop widget, shared with the others at its place (`stacks.ts`). */
  readonly stack?: string;
  readonly config: Readonly<Record<string, unknown>>;
}

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Card styles saved before the theme, transparent and custom choices. */
const LEGACY_BACKGROUND_STYLES: Readonly<Record<string, string>> = { auto: 'theme', solid: 'custom', dynamic: 'custom' };

/** Validated configuration of an instance: declared fields plus appearance fields, with defaults and bounds. */
export function widgetConfiguration(fields: readonly ConfigurationField[], stored: Readonly<Record<string, unknown>> = {}): Record<string, GosWidgetConfigValue> {
  return Object.fromEntries([...fields, ...WIDGET_APPEARANCE_FIELDS].map((field: ConfigurationField) => {
    const saved = stored[field.key];
    const value = field.key === 'background-style' && typeof saved === 'string' && Object.hasOwn(LEGACY_BACKGROUND_STYLES, saved)
      ? LEGACY_BACKGROUND_STYLES[saved]
      : saved ?? field.default;
    switch (field.type) {
      case 'switch': return [field.key, typeof value === 'boolean' ? value : Boolean(field.default)];
      case 'number': return [field.key, clamp(Number.isFinite(value) ? value as number : field.min!, field.min!, field.max!)];
      case 'select': return [field.key, field.choices!.includes(value as string) ? value as string : field.choices![0]!];
      case 'color': return [field.key, typeof value === 'string' && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value) ? value : '#ffffff'];
      default: return [field.key, typeof value === 'string' ? value.slice(0, field.editor ? LAUNCHERS_LENGTH : 1024) : ''];
    }
  }));
}

/** Parses `widget-instances`, dropping invalid entries and clamping positions and sizes. */
export function readWidgetInstances(text: string): WidgetInstance[] {
  let values: unknown;
  try {
    values = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(values)) return [];
  const ids = new Set<string>();
  return values.slice(0, 256).filter((instance) => {
    if (!instance || typeof instance.id !== 'string' || instance.id.length > 128 || ids.has(instance.id)
      || typeof instance.widget !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(instance.widget)
      || !WIDGET_TARGETS.includes(instance.target) || typeof instance.monitor !== 'string') return false;
    ids.add(instance.id);
    return true;
  }).map((instance) => ({
    id: instance.id,
    widget: instance.widget,
    target: instance.target,
    monitor: instance.target === 'dock' ? '*' : instance.monitor,
    column: clamp(Math.round(Number(instance.column) || 0), 0, 1024),
    row: clamp(Math.round(Number(instance.row) || 0), 0, 1024),
    anchor: isAnchor(instance.anchor) ? instance.anchor : 'tl',
    offsetX: clamp(Math.round(Number(instance.offsetX) || 0), -256, 256),
    offsetY: clamp(Math.round(Number(instance.offsetY) || 0), -256, 256),
    columns: clamp(Math.round(Number(instance.columns) || 7), 1, 40),
    rows: clamp(Math.round(Number(instance.rows) || 4), 1, 40),
    locked: Boolean(instance.locked),
    foreground: Boolean(instance.foreground),
    enabled: instance.enabled !== false,
    dockSize: instance.dockSize === 1 ? 1 : 0,
    ...(instance.target === 'desktop' && instance.stack && typeof instance.stack === 'string' && { stack: instance.stack.slice(0, 128) }),
    config: instance.config && typeof instance.config === 'object' && !Array.isArray(instance.config) ? instance.config : {},
  }));
}

/** State of one instance in the `widget-state` setting. */
export function readWidgetState(text: string, id: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text)[id];
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

/** Merges `changes` into the state of `id`. Refused above 16 KiB once serialized. */
export function writeWidgetState(text: string, id: string, changes: Readonly<Record<string, unknown>>): string {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('Etat de widget invalide');
  const value = { ...readWidgetState(text, id), ...changes };
  if (JSON.stringify(value).length > GOS_WIDGET_PACKAGE_LIMITS.maxStateBytes) throw new Error('Etat du widget trop volumineux');
  let stored: Record<string, unknown>;
  try {
    stored = JSON.parse(text);
  } catch {
    stored = {};
  }
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) stored = {};
  return JSON.stringify({ ...stored, [id]: value });
}

/** Removes the state of `id`. Returns undefined when there was none. */
export function removeWidgetState(text: string, id: string): string | undefined {
  try {
    const stored = JSON.parse(text);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored) || !Object.hasOwn(stored, id)) return undefined;
    delete stored[id];
    return JSON.stringify(stored);
  } catch {
    return undefined;
  }
}

export function cellSize(grid: number): number {
  return clamp(Math.round(Number(grid) || WIDGET_GRID_SIZE), 8, 128);
}

/** Pixel rectangle of a desktop instance in a monitor work area: its anchor point sits on its stored position. */
export function widgetGridPlacement(instance: WidgetInstance, area: Area, grid = WIDGET_GRID_SIZE): Area {
  const cell = cellSize(grid);
  const width = Math.min(area.width, instance.columns * cell);
  const height = Math.min(area.height, instance.rows * cell);
  const [fx, fy] = anchorFraction(instance.anchor ?? 'tl');
  const anchor = storedAnchorPoint({column: instance.column, row: instance.row,
    offsetX: instance.offsetX ?? 0, offsetY: instance.offsetY ?? 0}, cell);
  const left = clamp(anchor.x - fx * width, 0, Math.max(0, area.width - width));
  const top = clamp(anchor.y - fy * height, 0, Math.max(0, area.height - height));
  return {x: area.x + left, y: area.y + top, width, height};
}

/** Cells of the minimum size declared by a widget, at least 1. */
export function widgetMinimumCells(minimum: { width?: number; height?: number } | undefined, grid: number): {columns: number; rows: number} {
  const cell = cellSize(grid);
  return {
    columns: Math.max(1, Math.ceil((minimum?.width ?? 96) / cell)),
    rows: Math.max(1, Math.ceil((minimum?.height ?? 64) / cell)),
  };
}

/** Grows a desktop instance to the minimum size declared by its widget. */
export function widgetMinimumSize(instance: WidgetInstance, minimum: { width?: number; height?: number } | undefined, grid: number): WidgetInstance {
  if (instance.target !== 'desktop') return instance;
  const cells = widgetMinimumCells(minimum, grid);
  return {
    ...instance,
    columns: Math.max(instance.columns, cells.columns),
    rows: Math.max(instance.rows, cells.rows),
  };
}

/** Top-left grid cell of a desktop instance, from its anchor (the cell its rectangle starts in). */
function topLeftCell(instance: WidgetInstance, cell: number): {column: number; row: number} {
  const [fx, fy] = anchorFraction(instance.anchor ?? 'tl');
  return {
    column: Math.round((instance.column * cell + (instance.offsetX ?? 0) - fx * instance.columns * cell) / cell),
    row: Math.round((instance.row * cell + (instance.offsetY ?? 0) - fy * instance.rows * cell) / cell),
  };
}

/** First free grid cell for a `columns`×`rows` widget on `monitor`, or null when the screen is full. */
export function nextWidgetGridCell(instances: readonly WidgetInstance[], monitor: string, columns: number, rows: number,
  grid: number, width: number, height: number): { column: number; row: number } | null {
  const cell = cellSize(grid);
  const columnCount = clamp(Math.floor(width / cell), 1, 1024);
  const rowCount = clamp(Math.floor(height / cell), 1, 1024);
  const spanX = Math.min(columns, columnCount);
  const spanY = Math.min(rows, rowCount);
  const occupied = instances.filter((instance) => instance.enabled && instance.target === 'desktop' && instance.monitor === monitor)
    .map((instance) => ({...topLeftCell(instance, cell), columns: instance.columns, rows: instance.rows}));
  for (let row = 0; row <= rowCount - spanY; row++) {
    for (let column = 0; column <= columnCount - spanX; column++) {
      if (occupied.every((other) => column + spanX <= other.column || column >= other.column + other.columns
        || row + spanY <= other.row || row >= other.row + other.rows)) return { column, row };
    }
  }
  return null;
}

/** Copy of an instance with a new id, unlocked and placed on the first free cell of its monitor. */
export function duplicateWidgetInstance(instance: WidgetInstance, instances: readonly WidgetInstance[],
  monitors: readonly { id: string; workArea?: Area; width: number; height: number }[], grid: number, id: string): WidgetInstance | null {
  const copy: WidgetInstance = { ...instance, id, stack: undefined, config: JSON.parse(JSON.stringify(instance.config ?? {})), locked: false, enabled: true };
  if (copy.target !== 'desktop') return copy;
  // The copy is placed by its top-left cell, which is found below.
  const duplicate: WidgetInstance = {...copy, anchor: 'tl', offsetX: 0, offsetY: 0};
  const monitor = monitors.find((value) => value.id === duplicate.monitor);
  const area = monitor?.workArea ?? monitor;
  if (!area || !Number.isFinite(area.width) || !Number.isFinite(area.height)) return null;
  const cell = nextWidgetGridCell(instances, duplicate.monitor, duplicate.columns, duplicate.rows, grid, area.width, area.height);
  return cell ? { ...duplicate, ...cell } : null;
}
