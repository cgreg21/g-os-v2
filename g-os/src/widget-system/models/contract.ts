import { validateGosWidgetManifest, parseRange, parseVersion, satisfies, clamp } from 'gnome-extension-framework/runtime';
import { WIDGET_APPEARANCE_FIELDS, type ConfigurationField } from './instances.ts';
import { collectionError } from './collections.ts';
import { WIDGET_TARGETS, type WidgetTarget } from './targets.ts';
import { validateSimpleWidget } from './simple-widget.ts';

/** Version of this g-os build. Kept in step with package.json (see tests/contract.test.mjs). */
export const G_OS_VERSION = '2.0.0-alpha.0';

/**
 * Widget contract versions this host can run. Version 1 is the contract of g-os 1 (WIDGETS.md). It only
 * receives additions; a breaking change becomes version 2 and both are kept side by side.
 */
export const SUPPORTED_API_VERSIONS: readonly number[] = Object.freeze([1]);

/**
 * A widget.json for g-os 2: the g-os 1 manifest (JavaScript or `simple`), plus its own version and the
 * g-os versions it accepts.
 */
export interface WidgetManifest {
  readonly apiVersion: number;
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  /** Gallery category, one of the names in categories.ts; other values go to "Autres". */
  readonly category?: string;
  readonly version: string;
  readonly requires: { readonly 'g-os': string };
  /** Absent for JavaScript widgets. */
  readonly language?: 'simple';
  readonly entry?: string;
  readonly template?: string;
  readonly preview?: string;
  /** Captures by key: `desktop/<columns>x<rows>` for each desktop size, `dock/large` and `dock/square` for the Dock. */
  readonly previews?: Readonly<Record<string, string>>;
  /** Extra desktop sizes the widget supports, besides its default size, as `<columns>x<rows>`. */
  readonly sizes?: { readonly desktop?: readonly string[] };
  readonly css?: string;
  readonly icon?: string;
  readonly targets: readonly WidgetTarget[];
  readonly size?: { readonly columns: number; readonly rows: number };
  readonly minimum?: { readonly width: number; readonly height: number };
  readonly configuration?: readonly ConfigurationField[];
  /** What a click shows in the top bar, made by g-os; by default, the view of the widget on the desktop. */
  readonly details?: 'system' | 'batteries' | 'network' | 'disks' | 'calendar';
  /** Length of the large format in the Dock, in icons (2.5 by default, 2 to 5). */
  readonly dockLength?: number;
  /** False for a widget whose desktop card has no border: its settings then have no switch to remove it. */
  readonly border?: boolean;
  /** False for a widget without texts, or that has its own options to cut them in frosted glass. */
  readonly textGlass?: boolean;
  /** The format a new widget takes in the Dock: large by default. */
  readonly dockFormat?: 'large' | 'square';
  /** The options with which the « Thème » background draws a card; without them, the widget has a background of its own. Always, by default. */
  readonly themeCard?: Readonly<Record<string, string | number | boolean>>;
  readonly [key: string]: unknown;
}

/** The Dock format of a new widget, as an instance stores it: 0 large, 1 square. */
export const newDockSize = (manifest: Pick<WidgetManifest, 'dockFormat'> | undefined): 0 | 1 => (manifest?.dockFormat === 'square' ? 1 : 0);

/** Length of a widget in the Dock, in icons. */
export const dockLength = (manifest: Pick<WidgetManifest, 'dockLength'> | undefined, square: boolean): number =>
  square ? 1 : clamp(Number(manifest?.dockLength) || 2.5, 2, 5);

const ID = /^[a-z][a-z0-9-]{0,63}$/;
const ICON = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;

function assetError(path: unknown, field: string): string | undefined {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\')
    || path.split('/').some((part) => !part || part === '.' || part === '..')) return `"${field}" doit etre un chemin relatif au paquet.`;
  return undefined;
}

/** g-os 1 rules for the `simple` format (the JavaScript rules come from gef). */
function declarativeErrors(value: Record<string, any>): string[] {
  const errors: string[] = [];
  if (value.apiVersion !== 1) errors.push('"apiVersion" doit valoir 1.');
  if (typeof value.id !== 'string' || !ID.test(value.id)) errors.push('"id" : minuscules, chiffres et tirets, 64 caracteres au plus.');
  if (typeof value.name !== 'string' || !value.name.trim()) errors.push('"name" est obligatoire.');
  if (!Array.isArray(value.targets) || value.targets.length === 0 || value.targets.some((target: unknown) => !WIDGET_TARGETS.includes(target as WidgetTarget))) {
    errors.push('"targets" doit contenir "desktop", "dock" et/ou "topbar".');
  }
  if (value.entry !== undefined) errors.push('Widget Simple : "entry" ne doit pas etre fourni.');
  if (value.icon !== undefined && (typeof value.icon !== 'string' || !ICON.test(value.icon))) errors.push('"icon" invalide.');
  for (const field of ['preview', 'css'] as const) {
    if (value[field] !== undefined) {
      const error = assetError(value[field], field);
      if (error) errors.push(error);
    }
  }
  if (value.minimum && ['width', 'height'].some((key) => !Number.isInteger(value.minimum[key]) || value.minimum[key] < 1 || value.minimum[key] > 320)) {
    errors.push('"minimum" : largeur et hauteur entieres de 1 a 320.');
  }
  const configuration = value.configuration ?? [];
  if (!Array.isArray(configuration) || configuration.length > 128) {
    errors.push('"configuration" doit etre une liste de 128 champs au plus.');
    return errors;
  }
  const keys = new Set<string>(WIDGET_APPEARANCE_FIELDS.map((field) => field.key));
  for (const field of configuration) {
    if (!field || typeof field.key !== 'string' || !/^[a-z][a-z0-9-]*$/.test(field.key) || keys.has(field.key)
      || typeof field.title !== 'string' || !['switch', 'number', 'text', 'font', 'select', 'color'].includes(field.type)) {
      errors.push(`Champ de configuration invalide : ${field?.key ?? '?'}`);
      continue;
    }
    keys.add(field.key);
    if (field.type === 'select' && (!Array.isArray(field.choices) || field.choices.length === 0 || field.choices.some((choice: unknown) => typeof choice !== 'string'))) {
      errors.push(`${field.key} : choix invalides.`);
    }
    if (field.type === 'number' && (!Number.isFinite(field.min) || !Number.isFinite(field.max) || field.min > field.max)) errors.push(`${field.key} : limites invalides.`);
  }
  if (value.language === 'simple') {
    try {
      validateSimpleWidget(value as any);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return errors;
}

/** Validates a parsed widget.json for g-os 2. Returns every problem found, or an empty list. */
export function validateWidgetManifest(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['widget.json doit contenir un objet.'];
  const manifest = value as Record<string, any>;
  const declarative = manifest.language === 'simple';
  if (manifest.language !== undefined && !declarative) return ['"language" vaut "simple" ou est absent (JavaScript).'];
  const errors = declarative ? declarativeErrors(manifest) : validateGosWidgetManifest(value);
  if (typeof manifest.version !== 'string' || !parseVersion(manifest.version)) {
    errors.push('"version" doit etre une version semver, par exemple "1.0.0".');
  }
  const requires = manifest.requires;
  if (!requires || typeof requires !== 'object' || Array.isArray(requires)) {
    errors.push('"requires" doit indiquer les versions de g-os acceptees, par exemple {"g-os": ">=2.0.0 <3.0.0"}.');
  } else if (typeof requires['g-os'] !== 'string' || !parseRange(requires['g-os'])) {
    errors.push('"requires.g-os" doit etre un intervalle de versions valide, par exemple ">=2.0.0 <3.0.0".');
  }
  // The options shown as pictures are an addition of g-os 2: both formats get the same check.
  for (const field of Array.isArray(manifest.configuration) ? manifest.configuration : []) {
    if (field?.pictures !== undefined && (!Array.isArray(field.pictures) || field.pictures.length !== field.choices?.length
      || field.pictures.some((path: unknown) => assetError(path, field.key)))) errors.push(`${field.key} : images invalides.`);
    const error = field && collectionError(field, manifest.configuration);
    if (error) errors.push(error);
  }
  return errors;
}

/** Files a package must contain, from its manifest. */
export function manifestFiles(manifest: WidgetManifest): string[] {
  return [manifest.entry, manifest.template, manifest.preview, manifest.css, ...Object.values(manifest.previews ?? {}),
    ...(manifest.configuration ?? []).flatMap(({ pictures }) => pictures ?? [])]
    .filter((path): path is string => typeof path === 'string');
}

export type Compatibility =
  | { readonly compatible: true }
  | { readonly compatible: false; readonly reason: string };

/** Says whether this host can run a valid manifest. */
export function checkCompatibility(manifest: WidgetManifest, hostVersion = G_OS_VERSION): Compatibility {
  if (!SUPPORTED_API_VERSIONS.includes(manifest.apiVersion)) {
    return { compatible: false, reason: `Contrat de widget ${manifest.apiVersion} non pris en charge par g-os ${hostVersion}.` };
  }
  if (!satisfies(hostVersion, manifest.requires['g-os'])) {
    return { compatible: false, reason: `Ce widget demande g-os ${manifest.requires['g-os']}, version installee : ${hostVersion}.` };
  }
  return { compatible: true };
}
