import { createTaskScheduler } from 'gnome-extension-framework/ui';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, effect, GOSCache, clockFormatNeedsSeconds, formatClock } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.js';
import type { ExtensionInfo } from '../../core/services/tokens.js';
import type { SettingsService } from '../../core/services/settings-service.js';
import type { Screen, ScreensService } from '../../core/services/screens-service.js';
import type { LayoutService } from '../../core/services/layout-service.js';
import type { FocusService } from '../../core/services/focus-service.js';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.js';
import type { DesktopMenuService } from '../../core/services/desktop-menu-service.js';
import type { NotificationSourcesService } from '../../core/services/notification-sources-service.js';
import type { WidgetApiExtensions } from '../../widget-system/models/api-extensions.js';
import type { WidgetFactory } from '../../widget-system/services/widget-factory.js';
import type { WidgetCatalogService } from '../../widget-system/services/catalog-service.js';
import type { WidgetInstancesService } from '../../widget-system/services/instances-service.js';
import type { WidgetManagerBridge } from '../../widget-system/models/manager-bridge.js';
import { gnomeLogo, launcherIcon } from '../../core/services/apps.js';
import type { MiniWindowService } from '../../mini-window/services/mini-window-service.ts';
import type { SearchService } from '../../search/services/search-service.ts';
import type { AutoRotationService } from '../../rotation/services/auto-rotation-service.ts';
import type { RemindersService } from '../../reminders/services/reminders-service.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import type { WorkspacesService } from '../../workspaces/services/workspaces-service.ts';
import type { PanelDataService } from './panel-data-service.js';
import type { TrayService } from './tray-service.js';
import type { GlobalMenuService } from './global-menu-service.js';
import type { PanelDependencies } from './context.js';
import { PanelBar } from './panel-bar.js';
import { PanelEdgeWatcher } from './panel-edge-watcher.js';
import { applyMetrics } from '../models/metrics.js';
import { applyLayout } from './layout.js';
import { applyPanelKey } from './live-settings.js';
import { syncGlobalMenu, updateAppTitle } from './app-title.js';
import { updateNotifications } from './notifications.js';
import { syncNativeItems } from './native-items.js';
import { syncTopbarWidgets } from './topbar-widgets.js';
import { syncTrayItems } from './tray-items.js';
import { syncBackgroundItems } from './background-items.js';
import { adoptFoldPlace } from './fold-place.js';
import { widgetLayoutId } from '../models/panel-layout.js';

const FOLD_KEYS = new Set(['panel-collapse-items', 'panel-fold-by-place']);

const geometry = (screens: readonly Screen[]) => JSON.stringify(screens.map(({ id, index, primary, x, y, width, height }) =>
  [id, index, primary, x, y, width, height]));

/**
 * The top bar: hides the Shell panel and shows one PanelBar per monitor. The bars are rebuilt when a structural setting
 * changes, and updated in place for the others (see live-settings.ts). They follow a monitor that turns or changes its scale.
 */
export class PanelService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private bars: PanelBar[] = [];
  private wallClock: any;
  private invalidFormat: string | null = null;
  /** Monitor geometry the bars were built for: work area changes (the bar's own struts) do not rebuild. */
  private shape = '';
  private nativePanel: { visible: boolean; reactive: boolean } | undefined;
  /** Monitors where a window is maximized: their floating bar lies flush. Kept so that rebuilt bars match. */
  private pressed: ReadonlySet<number> = new Set<number>();

  constructor(
    private readonly extension: ExtensionInfo,
    private readonly settings: SettingsService,
    private readonly screens: ScreensService,
    private readonly layout: LayoutService,
    private readonly focus: FocusService,
    private readonly desktop: DesktopToggleService,
    private readonly desktopMenu: DesktopMenuService,
    private readonly notifications: NotificationSourcesService,
    private readonly data: PanelDataService,
    private readonly tray: TrayService,
    private readonly globalMenu: GlobalMenuService,
    private readonly extensions: WidgetApiExtensions,
    private readonly factory: WidgetFactory,
    private readonly instances: WidgetInstancesService,
    private readonly manager: WidgetManagerBridge,
    private readonly catalog: WidgetCatalogService,
    private readonly tiling: TilingService,
    private readonly reminders: RemindersService,
    private readonly miniWindow: MiniWindowService,
    private readonly workspaces: WorkspacesService,
    private readonly search: SearchService,
    private readonly rotation: AutoRotationService,
  ) {}

  start(): void {
    const panel = Main.panel as any;
    this.nativePanel = { visible: panel.visible ?? true, reactive: panel.reactive ?? true };
    panel.hide();
    panel.reactive = false;
    this.scope.add(() => {
      panel.visible = this.nativePanel!.visible;
      panel.reactive = this.nativePanel!.reactive;
    });
    adoptFoldPlace(this.settings);
    const cache = new GOSCache(256, 5 * 60 * 1000);
    this.scope.add(() => cache.clear());
    const settings = this.settings.settings;
    const dependencies: PanelDependencies = {
      extension: this.extension, settings: this.settings, layout: this.layout, focus: this.focus, desktop: this.desktop,
      desktopMenu: this.desktopMenu, data: this.data, tray: this.tray, globalMenu: this.globalMenu, extensions: this.extensions,
      factory: this.factory, instances: this.instances, catalog: this.catalog, manager: this.manager, tiling: this.tiling, reminders: this.reminders, search: this.search,
      miniWindow: this.miniWindow, workspaces: this.workspaces, rotation: this.rotation, cache,
      launcherIcon: () => launcherIcon(settings, 'panel', this.extension.dir),
      gnomeLogo: () => gnomeLogo(this.extension.dir),
    };
    this.wallClock = new GnomeDesktop.WallClock({ time_only: true });
    // Added first so that it runs last, once its signal is disconnected.
    this.scope.add(() => this.wallClock.run_dispose());
    this.scope.connect(this.wallClock, 'notify::clock', () => this.updateClocks());

    const rebuild = () => this.tasks.idle('rebuild', () => this.rebuild(dependencies));
    this.scope.add(this.screens.screens.subscribe((screens) => {
      if (geometry(screens) !== this.shape) this.tasks.idle('screens', () => this.arrange(dependencies));
    }));
    const live = { settings: this.settings, bars: () => this.bars, later: (name: string, callback: () => void) => this.tasks.idle(name, callback), rebuild };
    // A list of ticked items folded them before; a profile saved then brings it back.
    this.settings.watch((key) => FOLD_KEYS.has(key), () => this.tasks.idle('fold', () => adoptFoldPlace(this.settings)), this.scope);
    this.settings.watch((key) => key.startsWith('panel-') || key === 'show-active-app', (key) => {
      applyPanelKey(live, key);
      if (key === 'panel-clock-format' || key === 'panel-show-clock') this.updateClocks();
    }, this.scope);
    const each = (callback: (bar: PanelBar) => void) => () => {
      for (const bar of this.bars) callback(bar);
    };
    this.scope.add(this.tray.tray.subscribe(each(syncTrayItems)));
    this.scope.add(this.tray.background.subscribe(each(syncBackgroundItems)));
    this.scope.add(this.tray.gameMode.subscribe(each((bar) => bar.updateGameMode())));
    this.scope.add(this.globalMenu.sources.subscribe(each((bar) => { syncGlobalMenu(bar); applyMetrics(bar); })));
    this.scope.add(this.focus.focus.subscribe(each((bar) => { updateAppTitle(bar); applyMetrics(bar); })));
    this.scope.add(this.notifications.revision.subscribe(each(updateNotifications)));
    // A widget is added, removed or configured, or its module has finished loading.
    const syncWidgets = () => this.tasks.idle('widgets', each((bar) => { syncTopbarWidgets(bar); applyMetrics(bar); }));
    this.instances.watchTarget('topbar', syncWidgets, this.scope);
    this.scope.add(effect(() => {
      this.catalog.loaded.get();
      syncWidgets();
    }));
    this.scope.connect(Main.sessionMode, 'updated', each(syncNativeItems));
    this.scope.add(() => this.destroyBars());
    const edges = new PanelEdgeWatcher((pressed) => {
      this.pressed = pressed;
      for (const bar of this.bars) bar.setFlush(pressed.has(bar.screen.index));
    });
    edges.start();
    this.scope.add(() => edges.stop());
    // Build after GNOME Shell completes the enable/startup layout pass.
    rebuild();
  }

  stop(): void {
    this.tasks.destroy();
    this.scope.dispose();
  }

  private rebuild(dependencies: PanelDependencies): void {
    this.destroyBars();
    this.arrange(dependencies);
  }

  /** One bar for each monitor. Making one takes long: those of the monitors that are still there only move. */
  private arrange(dependencies: PanelDependencies): void {
    const screens = this.screens.screens.get();
    this.shape = geometry(screens);
    const kept = new Map<Screen, PanelBar>();
    // The others go first: they give back to the Shell what a new one takes.
    for (const bar of this.bars) {
      const screen = screens.find(({ id, index, primary }) => id === bar.screen.id && index === bar.screen.index && primary === bar.screen.primary);
      if (screen) kept.set(screen, bar);
      else bar.destroy();
    }
    this.bars = [];
    for (const screen of screens) {
      const same = kept.get(screen);
      if (same) {
        this.bars.push(same);
        same.moveTo(screen);
        continue;
      }
      try {
        const bar = new PanelBar(screen, dependencies);
        bar.setFlush(this.pressed.has(screen.index));
        bar.closeOtherCalendars = (owner) => {
          for (const other of this.bars) if (other !== owner) other.calendarMenu?.close();
        };
        bar.publishDetected = () => this.publishDetected();
        this.bars.push(bar);
        updateAppTitle(bar);
      } catch (error) {
        console.error(`g-os: barre de l'écran ${screen.id}`, error);
      }
    }
    this.updateClocks();
    for (const bar of this.bars) applyLayout(bar);
  }

  private destroyBars(): void {
    for (const bar of this.bars) bar.destroy();
    this.bars = [];
  }

  /** Widgets, tray and background icons of every bar, offered by the preferences as items that can be collapsed. */
  private publishDetected(): void {
    const widgets = new Map(this.instances.instances.get()
      .map(({ id, widget }) => [widgetLayoutId(id), this.catalog.entry(widget)?.manifest.name ?? widget]));
    const detected = Object.fromEntries(this.bars.flatMap((bar) => [...bar.items]
      .filter(([id]) => /^(?:tray|background|widget)-/.test(id))
      .map(([id, actor]) => [id, widgets.get(id) || actor.accessible_name || id]))
      .sort(([first], [second]) => first.localeCompare(second)));
    const settings = this.settings.settings;
    const saved = settings.get_value('panel-collapse-detected').deep_unpack();
    if (settings.is_writable('panel-collapse-detected') && JSON.stringify(saved) !== JSON.stringify(detected))
      settings.set_value('panel-collapse-detected', new GLib.Variant('a{ss}', detected));
  }

  private updateClocks(): void {
    const pattern = this.settings.string('panel-clock-format');
    let text: string;
    try {
      text = formatClock(GLib.DateTime.new_now_local(), pattern);
      this.invalidFormat = null;
    } catch (error) {
      if (this.invalidFormat !== pattern) console.warn('g-os : format de l’horloge invalide', error);
      this.invalidFormat = pattern;
      text = 'Format d’horloge invalide';
    }
    const seconds = this.settings.bool('panel-show-clock') && this.invalidFormat === null && clockFormatNeedsSeconds(pattern);
    if (this.wallClock && this.wallClock.force_seconds !== seconds) this.wallClock.force_seconds = seconds;
    for (const bar of this.bars) if (bar.clock.text !== text) bar.clock.text = text;
  }
}
