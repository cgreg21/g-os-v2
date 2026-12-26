/**
 * The reClock configuration: defaults, readers, and what each element looks like. Pure TypeScript, so it can be
 * tested with Node. The defaults must match the `default` values of widget.json (checked by the tests).
 */

import { clamp } from 'gnome-extension-framework/runtime';

export type Config = Readonly<Record<string, string | number | boolean>>;
export type ElementId = 'day' | 'date' | 'time' | 'secondary';
export type Target = 'desktop' | 'dock' | 'topbar';

export const ELEMENT_IDS: readonly ElementId[] = ['day', 'date', 'time', 'secondary'];

/** Font weights by the names offered in the configuration. */
export const WEIGHTS: Readonly<Record<string, number>> = {
  Fin: 200, 'Léger': 300, Normal: 400, Moyen: 500, 'Demi-gras': 600, Gras: 700, 'Très gras': 900,
};

/** Alignment choices, as the St label values: 1 start, 2 centre, 3 end. */
export const ALIGN: Readonly<Record<string, number>> = {
  Gauche: 1, Haut: 1, Centre: 2, Droite: 3, Bas: 3,
};

interface ElementDefaults {
  size: number;
  color: string;
  font: string;
  weight: string;
  italic: boolean;
  spacing: number;
  opacity: number;
  shadow: boolean;
  'shadow-color': string;
  'shadow-blur': number;
  'shadow-x': number;
  'shadow-y': number;
  blur: boolean;
  'blur-radius': number;
  'blur-tint': number;
}

const ELEMENT_DEFAULTS: Readonly<Record<ElementId, Partial<ElementDefaults>>> = {
  day: { size: 13, color: '#ff453a', weight: 'Gras', spacing: 0, opacity: 100, shadow: false, 'shadow-y': 2, 'shadow-blur': 6 },
  date: { size: 13, color: '#f5f5f7', weight: 'Moyen', spacing: 0, opacity: 62 },
  time: { size: 44, color: '#f5f5f7', weight: 'Léger', spacing: -1, opacity: 100 },
  secondary: { size: 12, color: '#f5f5f7', weight: 'Moyen', spacing: 0, opacity: 62 },
};

const BASE_DEFAULTS: Readonly<Record<string, string | number | boolean>> = {
  'show-day': true,
  'show-date': true,
  'show-time': true,
  'show-seconds': false,
  'show-timezone': false,
  'hour-format': '24 h',
  'time-separator': ':',
  'date-style': 'Court',
  'text-case': 'Majuscules',
  timezone: 'America/New_York',
  'timezone-label': 'NYC',
  layout: 'Colonne',
  'align-x': 'Centre',
  'align-y': 'Centre',
  gap: 4,
  'gap-custom': false,
  'date-gap': 4,
  'time-gap': 4,
  'secondary-gap': 4,
  padding: 8,
  fit: true,
};

const SHADOW_COLOR_DEFAULT = '#00000080';

/** Every default value, by configuration key, with the element fields spelled `<element>-<field>`. */
export const DEFAULTS: Readonly<Record<string, string | number | boolean>> = (() => {
  const values: Record<string, string | number | boolean> = { ...BASE_DEFAULTS };
  for (const id of ELEMENT_IDS) {
    const element = ELEMENT_DEFAULTS[id];
    const full: ElementDefaults = {
      size: 12, color: '#ffffff', font: '', weight: 'Normal', italic: false, spacing: 0, opacity: 100,
      shadow: false, 'shadow-color': SHADOW_COLOR_DEFAULT, 'shadow-blur': 6, 'shadow-x': 0, 'shadow-y': 2,
      blur: false, 'blur-radius': 12, 'blur-tint': 60,
      ...element,
    };
    for (const [field, value] of Object.entries(full)) values[`${id}-${field}`] = value;
  }
  return values;
})();

function raw(config: Config, key: string): string | number | boolean {
  const value = config[key];
  return value === undefined ? DEFAULTS[key] ?? '' : value;
}

export function flag(config: Config, key: string): boolean {
  const value = raw(config, key);
  return typeof value === 'boolean' ? value : Boolean(value);
}

export function text(config: Config, key: string): string {
  return String(raw(config, key));
}

/** A number, falling back to the default when the stored value is not a finite number. */
export function num(config: Config, key: string): number {
  const value = Number(raw(config, key));
  if (Number.isFinite(value)) return value;
  return Number(DEFAULTS[key]);
}

/** Font names: the theme font is written "Systeme" in older configurations, and means no font-family here. */
export function fontFamily(value: string): string {
  const name = value.trim().replace(/["\\]/g, '');
  return name === '' || name === 'Systeme' ? '' : name;
}

export interface ElementStyle {
  readonly size: number;
  readonly color: string;
  readonly font: string;
  readonly weight: number;
  readonly italic: boolean;
  readonly spacing: number;
  /** 0 to 100. */
  readonly opacity: number;
  readonly shadow: boolean;
  readonly shadowColor: string;
  readonly shadowBlur: number;
  readonly shadowX: number;
  readonly shadowY: number;
  /** Blurs what is behind the letters. */
  readonly blur: boolean;
  readonly blurRadius: number;
  /** How much of the colour stays over the blur, 0 to 100. */
  readonly blurTint: number;
}

export function elementStyle(config: Config, id: ElementId): ElementStyle {
  const key = (field: string) => `${id}-${field}`;
  return {
    size: num(config, key('size')),
    color: text(config, key('color')),
    font: fontFamily(text(config, key('font'))),
    weight: WEIGHTS[text(config, key('weight'))] ?? 400,
    italic: flag(config, key('italic')),
    spacing: num(config, key('spacing')),
    opacity: clamp(num(config, key('opacity')), 0, 100),
    shadow: flag(config, key('shadow')),
    shadowColor: text(config, key('shadow-color')),
    shadowBlur: Math.max(0, num(config, key('shadow-blur'))),
    shadowX: num(config, key('shadow-x')),
    shadowY: num(config, key('shadow-y')),
    blur: flag(config, key('blur')),
    blurRadius: Math.max(1, num(config, key('blur-radius'))),
    blurTint: clamp(num(config, key('blur-tint')), 0, 100),
  };
}

export type FlexAlign = 'start' | 'center' | 'end';

export interface LayoutSettings {
  readonly row: boolean;
  /** Alignment of the group of elements, for the Flex of the elements: along the direction of the layout. */
  readonly justify: FlexAlign;
  /** Horizontal and vertical alignment of the group in the widget, for the two Flex that wrap the elements. */
  readonly horizontal: FlexAlign;
  readonly vertical: FlexAlign;
  /** Horizontal text alignment of the elements of a column, as St label values (1 start, 2 centre, 3 end). */
  readonly textAlign: number;
  /** The pixels before each visible element, in their order: 0 for the first one, negative to bring two closer. */
  readonly gaps: readonly number[];
  readonly padding: number;
  readonly fit: boolean;
}

export function layoutSettings(config: Config, target: Target): LayoutSettings {
  const row = text(config, 'layout') === 'Ligne';
  const alignX = ALIGN[text(config, 'align-x')] ?? 2;
  const alignY = ALIGN[text(config, 'align-y')] ?? 2;
  return {
    row,
    justify: flexAlign(row ? alignX : alignY),
    horizontal: flexAlign(alignX),
    vertical: flexAlign(alignY),
    textAlign: alignX,
    gaps: visibleElements(config, target).map((id, index) => (index === 0 ? 0 : gapBefore(config, id))),
    // The top bar has no room for a margin, and always fits its text to the bar.
    padding: target === 'topbar' ? 0 : Math.max(0, num(config, 'padding')),
    fit: target === 'topbar' || flag(config, 'fit'),
  };
}

/** The space before an element: its own, or the one that all of them share. */
function gapBefore(config: Config, id: ElementId): number {
  return flag(config, 'gap-custom') ? num(config, `${id}-gap`) : Math.max(0, num(config, 'gap'));
}

/** The Flex alignment of an St alignment value (1 start, 2 centre, 3 end). */
function flexAlign(value: number): FlexAlign {
  return value === 1 ? 'start' : value === 3 ? 'end' : 'center';
}

/** The elements shown, in their order. The top bar shows the time alone. */
export function visibleElements(config: Config, target: Target): ElementId[] {
  if (target === 'topbar') return ['time'];
  const shown: ElementId[] = [];
  if (flag(config, 'show-day')) shown.push('day');
  if (flag(config, 'show-date')) shown.push('date');
  if (flag(config, 'show-time')) shown.push('time');
  if (flag(config, 'show-timezone')) shown.push('secondary');
  return shown;
}
