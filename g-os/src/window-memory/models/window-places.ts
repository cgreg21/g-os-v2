import { isRect, type Rect } from '../../tiling/models/tiles.ts';

/** Where the applications had their window. Plain data, so it can be tested with Node. */

export interface WindowPlace {
  readonly screen: string;
  /** From 1; 0 for a window shown on all of them. */
  readonly workspace: number;
  readonly maximized: boolean;
  /** The zone, in cells of the grid. */
  readonly zone: Rect | null;
  /**
   * The last place out of the zones and not maximized, in fractions of the whole screen; null when unknown. Its free area
   * would not do: it changes with the overview and with a maximized window.
   */
  readonly frame: Rect | null;
}

/** By desktop file, from the oldest to the latest. */
export type WindowPlaces = Readonly<Record<string, WindowPlace>>;

export const WINDOW_PLACES = 'window-memory-places';
/** The applications kept. */
const MAX = 100;
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isPlace = (value: unknown): value is WindowPlace => isRecord(value) && typeof value.screen === 'string'
  && Number.isInteger(value.workspace) && (value.workspace as number) >= 0 && typeof value.maximized === 'boolean'
  && (value.zone === null || isRect(value.zone)) && (value.frame === null || isRect(value.frame));

/** The places of the settings; those that cannot be read are left out. */
export function readPlaces(text: string): WindowPlaces {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, WindowPlace] => isPlace(entry[1]))) : {};
  } catch {
    return {};
  }
}

/** Keeps the place of an application. In a zone or maximized, its window still knows the frame it had before. */
export function withPlace(places: WindowPlaces, app: string, place: WindowPlace): WindowPlaces {
  const { [app]: before, ...others } = places;
  const frame = place.maximized || place.zone ? before?.frame ?? null : place.frame;
  return Object.fromEntries([...Object.entries(others), [app, { ...place, frame }] as const].slice(-MAX));
}

export const withoutPlaces = (places: WindowPlaces, apps: readonly string[]): WindowPlaces =>
  Object.fromEntries(Object.entries(places).filter(([app]) => !apps.includes(app)));
