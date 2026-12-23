import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, requestJson } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { inPeriod, minutesOf } from '../../common/models/day-time.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { parseWeatherLocation } from '../../panel/services/data-indicators.ts';
import { isNight } from '../models/sun.ts';
import { pairedTheme, readPlace } from '../models/theme-pair.ts';

const ENABLED = 'theme-auto';
/** 0: from sunset to sunrise; 1: at fixed hours. */
const MODE = 'theme-auto-mode';
const FROM = 'theme-dark-from';
const TO = 'theme-dark-to';
const THEMES = 'theme-auto-themes';
const CITY = 'panel-weather-location';
/** Where the city is: asked once. */
const PLACE = 'theme-place';
/** The last style the hour asked for: the style only follows it when it changes, so a choice made by hand stays. */
const LAST = 'theme-auto-last';
const SCHEME = 'color-scheme';
const GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&format=json&name=';
/** Between two tries to find a city, in minutes. */
const RETRY = 15;
const USER_THEME = 'user-theme@gnome-shell-extensions.gcampax.github.com';

/** Whether a theme is installed, with a part for GTK or for the Shell. */
function installed(name: string, part: string): boolean {
  const folders = [GLib.build_filenamev([GLib.get_home_dir(), '.themes']),
    ...[GLib.get_user_data_dir(), ...GLib.get_system_data_dirs()].map((folder) => GLib.build_filenamev([folder, 'themes']))];
  return folders.some((folder) => GLib.file_test(GLib.build_filenamev([folder, name, part]), GLib.FileTest.IS_DIR));
}

/** The light style by day and the dark one by night, with the matching versions of the themes. */
export class ThemeScheduleService implements Service {
  private readonly scope = new ResourceScope();
  private readonly desktop = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
  private request: { cancel(): void } | null = null;

  constructor(private readonly settings: SettingsService, private readonly clock: ClockService) {}

  start(): void {
    const { settings, scope } = this;
    settings.watch([ENABLED], () => {
      settings.setString(LAST, '');
      this.check();
    }, scope);
    settings.watch([MODE, FROM, TO, CITY, PLACE], () => this.check(), scope);
    // The clock ticks every minute, and at once when the computer wakes up.
    scope.connect(this.clock.time!, 'notify::clock', () => this.check(minutesOf(new Date()) % RETRY === 0));
    this.check();
  }

  stop(): void {
    this.scope.dispose();
    this.request?.cancel();
    this.request = null;
  }

  private check(locate = true): void {
    const { settings } = this;
    if (!settings.bool(ENABLED)) return;
    const wanted = this.dark(locate) ? 'dark' : 'light';
    if (settings.string(LAST) === wanted) return;
    settings.setString(LAST, wanted);
    this.apply(wanted === 'dark');
  }

  /** The hours stand in for the sun until the city is found. */
  private dark(locate: boolean): boolean {
    const { settings } = this;
    const now = new Date();
    if (settings.int(MODE) === 0) {
      const city = settings.string(CITY).trim();
      const place = readPlace(settings.string(PLACE), city);
      if (place) return isNight(now, place.latitude, place.longitude);
      if (locate && city) void this.locate(city);
    }
    return inPeriod(now, settings.int(FROM), settings.int(TO));
  }

  private async locate(city: string): Promise<void> {
    this.request?.cancel();
    const request = requestJson({ Gio, GLib, Soup } as any, GEOCODING + encodeURIComponent(city), 10);
    this.request = request;
    try {
      const { latitude, longitude } = parseWeatherLocation(await request.promise);
      if (this.request === request) this.settings.setString(PLACE, JSON.stringify({ city, latitude, longitude }));
    } catch (error) {
      if (this.request === request) console.warn('g-os: city of the theme:', error);
    }
  }

  private apply(dark: boolean): void {
    const { desktop } = this;
    const scheme = dark ? 'prefer-dark' : 'default';
    const changes: [Gio.Settings, string, string][] = [[desktop, SCHEME, scheme]];
    if (this.settings.bool(THEMES)) {
      const shell = (Main.extensionManager as any).lookup(USER_THEME)?.stateObj?.getSettings?.() as Gio.Settings | undefined;
      changes.push([desktop, 'gtk-theme', pairedTheme(desktop.get_string('gtk-theme'), dark, (name) => installed(name, 'gtk-3.0'))]);
      if (shell) changes.push([shell, 'name', pairedTheme(shell.get_string('name'), dark, (name) => installed(name, 'gnome-shell'))]);
    }
    const needed = changes.filter(([settings, key, value]) => settings.get_string(key) !== value);
    if (needed.length === 0) return;
    // The screen fades from one style to the other, as with the button of GNOME.
    (Main.layoutManager as any).screenTransition.run();
    for (const [settings, key, value] of needed) settings.set_string(key, value);
  }
}
