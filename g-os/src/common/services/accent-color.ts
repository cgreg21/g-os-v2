import Gio from 'gi://Gio';

/** The GNOME accent colours (`org.gnome.desktop.interface accent-color`), as libadwaita draws them. */
const ACCENT_COLORS: Readonly<Record<string, string>> = {
  blue: '#3584e4', teal: '#2190a4', green: '#3a944a', yellow: '#c88800', orange: '#ed5b00',
  red: '#e62d42', pink: '#d56199', purple: '#9141ac', slate: '#6f8396',
};
const DEFAULT_ACCENT = 'blue';

export interface AccentColor {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
}

type Listener = (color: AccentColor) => void;

let settings: Gio.Settings | null = null;
const listeners = new Set<Listener>();

/** The accent colour the user chose in GNOME Settings, as RGB channels from 0 to 255. */
export function accentColor(): AccentColor {
  const name = settings?.get_string('accent-color') || DEFAULT_ACCENT;
  const hex = ACCENT_COLORS[name] ?? ACCENT_COLORS[DEFAULT_ACCENT]!;
  return {
    red: Number.parseInt(hex.slice(1, 3), 16),
    green: Number.parseInt(hex.slice(3, 5), 16),
    blue: Number.parseInt(hex.slice(5, 7), 16),
  };
}

/** Calls `listener` each time the accent colour changes; returns the function that stops it. */
export function onAccentColor(listener: Listener): () => void {
  if (!settings) {
    settings = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
    settings.connect('changed::accent-color', () => {
      const color = accentColor();
      for (const notify of [...listeners]) notify(color);
    });
  }
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
