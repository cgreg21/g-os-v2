import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { disconnect, formatBytes, formatDuration, clamp, untracked } from 'gnome-extension-framework/runtime';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { WidgetApiExtensions } from '../models/api-extensions.ts';
import type { WidgetCatalogService } from './catalog-service.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import type { CatalogEntry } from '../models/catalog.ts';
import { joinPath } from '../models/file-system.ts';
import type { WidgetFileSystem } from '../models/file-system.ts';
import type { WidgetInstance } from '../models/instances.ts';
import { blurText } from '../../blur/services/text-blur.ts';
import { createElements } from './elements.ts';
import { progressRing, sparkline } from '../components/widget-charts.ts';
import { watchLaunchItems } from './launch-items.ts';
import { createSystemApi } from './system.ts';
import type { ViewScope } from '../models/view-scope.ts';
import type { CompactApi, CompactView } from '../../../types/compact-view.js';
import type { LaunchApi } from '../../../types/launch-items.js';

export interface ApiDependencies {
  readonly fs: WidgetFileSystem;
  readonly settings: SettingsService;
  readonly clock: ClockService;
  readonly instances: WidgetInstancesService;
  readonly extensions: WidgetApiExtensions;
  readonly catalog: Pick<WidgetCatalogService, 'catalog' | 'entry'>;
}

export interface ViewTarget {
  readonly instance: WidgetInstance;
  readonly entry: CatalogEntry;
  readonly config: Readonly<Record<string, unknown>>;
  /** Dock screen, when the view is in the Dock or its detail panel. */
  readonly screen?: unknown;
  /** Called by `setDynamicLevel` with a 0..1 level. The card no longer animates with it. */
  readonly setDynamicLevel: (level: number) => void;
  /** Draws the widget in the bar and in the Dock. */
  readonly compact: Pick<CompactApi, 'compactFormat' | 'compact'>;
  readonly setEmpty: (empty: boolean) => void;
  readonly setCalling: (calling: boolean) => void;
  /** Called when the widget opens something: the menu that shows it closes. */
  readonly launched: () => void;
}

function assetPath(path: string): string {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\')
    || path.split('/').some((part) => !part || part === '.' || part === '..')) throw new Error('Chemin de ressource de widget invalide');
  return path;
}

/** The `api` object of the widget contract, version 1 (g-os WIDGETS.md), for one view. */
export function createWidgetApi(dependencies: ApiDependencies, target: ViewTarget, scope: ViewScope) {
  const { settings, clock, instances, extensions } = dependencies;
  const { instance, entry } = target;
  const tooltip = (actor: unknown, title: string | (() => string)) => {
    if (extensions.has('tooltip')) extensions.get('tooltip')(target.screen, actor, title, { magnify: false, scroll: false });
  };
  const elements = createElements({ scope, widget: instance.widget, target: instance.target, tooltip: tooltip as any });
  const watchClock = (callback: () => void) => {
    // The panel clock (`time`) and the full clock (`full`) notify in no fixed order: listening to both makes the
    // callback read the new minute from the time text even when it runs before the panel clock has changed.
    const guarded = scope.guard(callback);
    for (const wallClock of [clock.time, clock.full]) {
      if (!wallClock) continue;
      const id = wallClock.connect('notify::clock', guarded);
      scope.add(() => wallClock.disconnect(id));
    }
  };
  // Untracked: a widget that reads its choice in a computed value would read it again just before it is replaced.
  const addedChoices = (key: string) =>
    (untracked(() => dependencies.catalog.entry(instance.widget))?.added?.[key] ?? []).map(({ value, folder, picture }) => ({ value, folder, picture }));
  return {
    version: 1,
    ...elements,
    sparkline,
    progressRing,
    ...createSystemApi(scope, extensions),
    compactFormat: target.compact.compactFormat,
    compact: (view: CompactView) => { if (!scope.disposed) target.compact.compact(view); },
    setEmpty: (empty: boolean) => { if (!scope.disposed) target.setEmpty(Boolean(empty)); },
    setCalling: (calling: boolean) => { if (!scope.disposed) target.setCalling(Boolean(calling)); },
    get sharedTimer() {
      return extensions.has('sharedTimer') ? extensions.get('sharedTimer')() : undefined;
    },
    formatDuration,
    formatBytes,
    wallTime: () => Date.now(),
    notify: (title: string, message = '') => !scope.disposed && Main.notify(title, message),
    homeDirectory: () => GLib.get_home_dir(),
    asset: (path: string) => dependencies.fs.uri(joinPath(entry.directory, assetPath(path))),
    /** What the user added to an option that has a `collection`: its value, its folder, and where its picture can be drawn. */
    addedChoices,
    /** The same, at once and each time the user adds, changes or removes one. */
    watchAddedChoices: (key: string, callback: (choices: ReturnType<typeof addedChoices>) => void) => {
      if (scope.disposed) return;
      const show = scope.guard(() => callback(addedChoices(key))) as () => void;
      scope.add(dependencies.catalog.catalog.subscribe(show));
      show();
    },
    fileIcon: (uri: string) => new Gio.FileIcon({ file: Gio.File.new_for_uri(uri) }),
    now: () => GLib.DateTime.new_now_local(),
    clockText: () => clock.full?.clock ?? '',
    clockTimeText: () => clock.time?.clock ?? '',
    watchClock,
    onCleanup: (callback: () => void) => scope.add(callback),
    connect: (object: any, signal: string, callback: (...args: unknown[]) => unknown) => {
      const id = object.connect(signal, scope.guard(callback));
      scope.add(disconnect(object, id));
      return id;
    },
    every: (milliseconds: number, callback: () => void) => {
      const tick = scope.guard(callback);
      let id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.max(100, milliseconds), () => {
        if (scope.disposed) {
          id = 0;
          return GLib.SOURCE_REMOVE;
        }
        tick();
        return GLib.SOURCE_CONTINUE;
      });
      scope.add(() => {
        if (id) GLib.source_remove(id);
        id = 0;
      });
    },
    /**
     * On the desktop, blurs what is behind the letters of a label, once per label. `changed` tells whether the blur is
     * shown, at once then at each change.
     */
    blurText: (label: St.Label, radius: number, changed: (shown: boolean) => void) => {
      if (!scope.disposed && instance.target === 'desktop') scope.add(blurText(label, Number(radius) || 0, scope.guard(changed) as (shown: boolean) => void));
    },
    setDynamicLevel: (value: number) => !scope.disposed && target.setDynamicLevel(clamp(Number(value) || 0, 0, 1)),
    saveConfig: (changes: Record<string, unknown>) => {
      if (!scope.disposed) instances.update(instance.id, { config: { ...instance.config, ...changes } });
    },
    getState: () => instances.state(instance.id),
    saveState: (changes: Record<string, unknown>) => {
      if (!scope.disposed) instances.saveState(instance.id, changes);
    },
    watchState: (callback: (state: Record<string, unknown>) => void) => {
      const id = settings.settings.connect('changed::widget-state', scope.guard(() => callback(instances.state(instance.id))));
      scope.add(() => settings.settings.disconnect(id));
    },
    openConfiguration: () => !scope.disposed && extensions.get('openManager')(instance.target, instance.monitor, instance.id),
    mediaState: () => extensions.get('media').state(),
    mediaAction: (action: string) => !scope.disposed && extensions.get('media').action(action),
    mediaCycle: () => !scope.disposed && extensions.get('media').cycle(),
    /** Follows the players while the widget lives; the media service keeps them tracked meanwhile. */
    watchMedia: (callback: () => void) => {
      if (scope.disposed) return;
      const media = extensions.get('media');
      scope.add(media.retain());
      scope.add(media.subscribe(scope.guard(() => callback()) as () => void));
    },
    /** Where the track is, in seconds; null when the player does not tell. */
    mediaPosition: async () => (scope.disposed ? null : extensions.get('media').position()),
    /** How far the track is; it hides itself when the player does not tell. */
    createMediaProgress: () => (scope.disposed ? null : extensions.get('media').progress(scope)),
    watchWeather: (callback: (weather: Record<string, unknown>) => void) => {
      if (scope.disposed) return;
      let subscription: { unsubscribe(): void; read(): { weather: unknown; error?: string } } | undefined;
      const subscribe = () => {
        subscription?.unsubscribe();
        subscription = undefined;
        const city = settings.string('panel-weather-location');
        const show = scope.guard(() => { if (subscription) callback({ ...subscription.read(), city }); }) as () => void;
        subscription = extensions.get('weather')(city, show);
        // Another view may have what is needed already: nothing new would come before long.
        show();
      };
      const id = settings.settings.connect('changed::panel-weather-location', scope.guard(subscribe));
      scope.add(() => {
        settings.settings.disconnect(id);
        subscription?.unsubscribe();
      });
      subscribe();
    },
    /** The next event of the calendars within a day, or null; at once, then at each change. */
    watchNextEvent: (callback: (event: unknown) => void) => { if (!scope.disposed) extensions.get('nextEvent')(scope.guard(callback) as () => void, scope); },
    watchLaunchItems: ((value, callback) => { if (!scope.disposed) watchLaunchItems(value, callback, target.launched, scope); }) as LaunchApi['watchLaunchItems'],
    createMonthCalendar: () => (scope.disposed ? null : extensions.get('monthCalendar')(scope)),
    /** For the widgets of g-os 1: the time or the date in the Dock, as a compact view. */
    createDockBuiltin: (type: string) => {
      if (scope.disposed) return null;
      const show = () => {
        const text = (pattern: string) => GLib.DateTime.new_now_local().format(pattern) ?? '';
        const time = clock.time?.clock ?? '';
        const [title, detail, square] = type === 'clock' ? [time, text('%a %-d %b'), time.replace(':', '\n')]
          : [text('%-d %b'), text('%A'), text('%-d\n%b')];
        target.compact.compact(target.compact.compactFormat === 'square' ? { pictures: [{ text: square }], name: `${title} — ${detail}` } : { title, detail });
      };
      show();
      watchClock(show);
      return { actor: new St.Widget() };
    },
    orientation: Clutter.Orientation,
  };
}
