import { readRecord } from 'gnome-extension-framework/runtime';

/** The light and dark versions of a theme, by their names. Plain data, so it can be tested with Node. */

const VERSION = /[-_ ]?(dark|light)$/i;

/** The version of a theme for the light or the dark style; the same one when the other is not installed. */
export function pairedTheme(name: string, dark: boolean, installed: (name: string) => boolean): string {
  const base = name.replace(VERSION, '');
  if (!base) return name;
  const names = dark ? [`${base}-Dark`, `${base}-dark`] : [`${base}-Light`, `${base}-light`, base];
  // A theme already in the right version stays, whatever the way its name is written.
  const version = VERSION.exec(name)?.[1]?.toLowerCase();
  if (version === (dark ? 'dark' : 'light')) return name;
  return names.find((other) => installed(other)) ?? name;
}

export interface Place {
  readonly city: string;
  readonly latitude: number;
  readonly longitude: number;
}

/** The place kept in the settings, if it is the one of this city. */
export function readPlace(text: string, city: string): Place | null {
  const place = readRecord(text) as Partial<Place>;
  return place.city === city && Number.isFinite(place.latitude) && Number.isFinite(place.longitude) ? place as Place : null;
}
