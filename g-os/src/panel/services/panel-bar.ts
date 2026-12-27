import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { animationsEnabled } from 'gnome-extension-framework/ui';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import type { Screen } from '../../core/services/screens-service.ts';
import { PanelCollapse } from '../models/panel-collapse.ts';
import type { PanelDependencies } from './context.ts';
import { addButton } from './buttons.ts';
import { createLauncher } from './launcher.ts';
import { createAppTitle, syncGlobalMenu } from './app-title.ts';
import { createClock } from './clock.ts';
import { createNotifications } from './notifications.ts';
import { createStatusButtons } from './status-buttons.ts';
import { createSession } from './session.ts';
import { createIndicators } from './indicators.ts';
import { PanelGlide } from './panel-glide.ts';
import { BarRoomKeeper } from './bar-room-keeper.ts';
import { adoptNativeItems, restoreNativeItems } from './native-items.ts';
import { initializeLayout, showFoldable, syncCollapse } from './layout.ts';
import { syncTrayItems } from './tray-items.ts';
import { syncBackgroundItems } from './background-items.ts';
import { syncTopbarWidgets, type TopbarWidgetButton } from './topbar-widgets.ts';
import { PANEL_BACKGROUND_THEME, applyMetrics, setupBlur } from '../models/metrics.ts';
import { createPanelBox, createPanelSpacer } from '../components/panel-frame.ts';
import { createCollapseSlot } from '../components/collapse-slot.ts';
import { panelPlacement, panelReservation } from '../models/panel-placement.ts';
import { EdgeFade } from '../../blur/services/edge-fade.ts';

/** In the theme mode, GNOME Shell's native panel classes let the active theme supply background, colors and borders. */
const panelClass = (mode: number) =>
  mode === PANEL_BACKGROUND_THEME ? 'g-os-secondary-panel panel g-os-panel' : 'g-os-secondary-panel';

/**
 * The bar of one monitor. Its parts live in the files of this folder, as functions that receive the bar; the
 * bar holds the actors they share. Everything a part creates is released by `scope`.
 */
export class PanelBar {
  readonly scope = new ResourceScope();
  readonly panel: St.BoxLayout;
  /** Buttons resized by applyMetrics. */
  readonly sized = new Set<any>();
  /** Items of the layout, by layout id. */
  readonly items = new Map<string, any>();
  readonly trayButtons = new Map<string, any>();
  readonly backgroundButtons = new Map<string, any>();
  /** Top bar widgets of this monitor, by instance id. */
  readonly widgetButtons = new Map<string, TopbarWidgetButton>();
  /** The optional indicators, by layout id, with what they were made from and what releases them. */
  readonly indicators = new Map<string, { button: any; key: string; scope: ResourceScope }>();
  readonly glide = new PanelGlide(this);
  readonly room = new BarRoomKeeper(this);
  /** Widest text of the application title, and the width it gets when the bar is short of room. */
  titleCap = Infinity;
  titleRoom: number | null = null;
  /** Items that go with the folded ones, before the arrow, for want of room. */
  folding: readonly string[] = [];
  readonly statusButtons: any[] = [];
  nativeItems = new Map<string, { actor: any; parent: any; index: number }>();
  metrics: any = null;
  layout: string[] = [];
  zones: Map<string, { zone: any; content: any }> | null = null;
  collapse: PanelCollapse | null = null;
  /** A window is maximized on this monitor: the bar lies flush with the edges even when it floats. */
  flush = false;
  dragState: any = null;
  dragPreview: any = null;
  blurTheme: St.BoxLayout | null = null;
  blurScope: ResourceScope | null = null;
  launcherIcon: any;
  launcherButton: any;
  appLabel: any;
  appButton: any;
  globalMenu: any = null;
  globalMenuBox: any = null;
  globalMenuSources: unknown = null;
  clock: any;
  clockButton: any;
  calendarMenu: PopupMenu.PopupMenu | null = null;
  notificationButton: any;
  notificationController: any;
  searchButton: any;
  /** The progressive blur of the wallpaper behind the bar. */
  private fade: EdgeFade | null = null;
  /** Invisible strip at the top of the monitor that holds the work area for the bar, floating or not. */
  reservation: St.Widget | null = null;
  preferencesButton: any;
  gameModeButton: any;
  collapseButton: any;
  sessionButton: any;
  /** Set by the panel service: closes the calendars of the other monitors, and publishes collapsible icons. */
  closeOtherCalendars: ((bar: PanelBar) => void) | undefined;
  publishDetected: () => void = () => {};

  constructor(private monitor: Screen, readonly deps: PanelDependencies) {
    const settings = deps.settings;
    this.panel = createPanelBox({ height: settings.int('panel-height'), reactive: true,
      styleClass: panelClass(settings.int('panel-background-mode')) });
    // Released last: panel controls are destroyed while the panel is still on stage, then it leaves the chrome.
    this.scope.add(() => {
      if (this.panel.get_parent()) Main.layoutManager.removeChrome(this.panel);
      this.panel.destroy();
    });
    this.scope.add(() => {
      for (const child of this.panel.get_children()) child.destroy();
    });
    this.scope.add(() => restoreNativeItems(this));
    this.scope.add(() => {
      if (this.reservation?.get_parent()) Main.layoutManager.removeChrome(this.reservation);
      this.reservation?.destroy();
    });
    this.build();
  }

  /** The monitor of the bar, as it is now. */
  get screen(): Screen {
    return this.monitor;
  }

  /** The monitor has another place or another size: it has turned, or its scale has changed. */
  moveTo(monitor: Screen): void {
    this.monitor = monitor;
    (Main.panel.menuManager as any).activeMenu?.close();
    this.glide.settle();
    this.place();
    this.updateFade();
    this.publishReservation();
    syncTopbarWidgets(this);
    applyMetrics(this);
  }

  dnd() {
    return this.deps.layout.dnd(this.screen.id);
  }

  /** Registers a menu with the Shell menu manager until the bar is destroyed. */
  trackMenu(menu: PopupMenu.PopupMenu): void {
    Main.panel.menuManager.addMenu(menu);
    let tracked = true;
    // The menu manager forgets by itself a menu that is destroyed before the bar.
    menu.connect('destroy', () => { tracked = false; });
    this.scope.add(() => {
      if (!tracked) return;
      menu.close();
      Main.panel.menuManager.removeMenu(menu);
    });
  }

  private build(): void {
    const { settings, extension } = this.deps;
    createLauncher(this);
    createAppTitle(this);
    syncGlobalMenu(this);
    this.scope.add(() => this.globalMenu?.destroy());
    this.panel.add_child(createPanelSpacer());
    createClock(this);
    this.searchButton = addButton(this, {
      iconName: 'system-search-symbolic',
      accessibleName: 'Rechercher', visible: settings.bool('panel-show-search'),
    });
    this.searchButton.connect('clicked', () => this.deps.search.toggle());
    this.panel.add_child(this.searchButton);
    this.preferencesButton = addButton(this, {
      iconName: 'preferences-system-symbolic',
      accessibleName: 'Préférences G-Os', visible: settings.bool('panel-show-preferences'),
    });
    this.preferencesButton.connect('clicked', () => extension.openPreferences());
    this.panel.add_child(this.preferencesButton);
    createNotifications(this);
    this.gameModeButton = addButton(this, { iconName: 'input-gaming-symbolic', accessibleName: 'GameMode actif', canFocus: false, visible: false });
    this.panel.add_child(this.gameModeButton);
    this.updateGameMode();
    createStatusButtons(this);
    createSession(this);
    adoptNativeItems(this);
    createIndicators(this);
    this.createCollapse();
    this.collectItems();
    initializeLayout(this);
    // Tray and background-app icons join the layout as items of their own, so they come after it exists.
    syncTrayItems(this);
    syncBackgroundItems(this);
    syncTopbarWidgets(this);
    applyMetrics(this);
    this.reservation = new St.Widget({ reactive: false });
    this.place();
    // The reservation goes first, below the bar: a drag looks for its target in every actor, reactive or not, and
    // would only find the reservation.
    Main.layoutManager.addChrome(this.reservation, { affectsStruts: true, trackFullscreen: true });
    settleChildStyles(this.panel);
    Main.layoutManager.addChrome(this.panel, { trackFullscreen: true });
    this.scope.add(() => this.blurScope?.dispose());
    setupBlur(this);
    applyMetrics(this);
    this.fade = new EdgeFade(this.screen.index, 'top');
    this.scope.add(() => this.fade?.destroy());
    this.updateFade();
    this.glide.start();
    this.room.start();
  }

  /**
   * Sets the bar on its monitor: inset when it floats, flush while a window is maximized under it. The frame moves
   * at once, and so does the reservation that holds the work area; with `animate`, the bar glides from where it was.
   */
  private place(animate = false): void {
    const settings = this.deps.settings;
    const from = { x: this.panel.x + this.panel.translation_x, y: this.panel.y + this.panel.translation_y };
    const placement = panelPlacement(this.screen, settings.bool('panel-floating'), settings.int('panel-edge-margin'), this.flush);
    this.panel.set_position(placement.x, placement.y);
    this.panel.set_width(placement.width);
    const reservation = panelReservation(this.screen, settings.int('panel-height'), settings.bool('panel-floating'), settings.int('panel-edge-margin'), this.flush);
    this.reservation?.set_position(reservation.x, reservation.y);
    this.reservation?.set_size(reservation.width, reservation.height);
    if (animate) this.slide(from, placement);
    else this.rest();
  }

  /** Slides the bar from `from` to its frame, like the Dock slides to its edge: the same duration setting. */
  private slide(from: { x: number; y: number }, to: { x: number; y: number }): void {
    this.panel.remove_all_transitions();
    const offsetX = from.x - to.x;
    const offsetY = from.y - to.y;
    const duration = this.deps.settings.int('dock-maximize-slide-duration') || 240;
    if (!animationsEnabled() || duration <= 0 || (offsetX === 0 && offsetY === 0)) {
      this.rest();
      return;
    }
    this.panel.translation_x = offsetX;
    this.panel.translation_y = offsetY;
    this.panel.ease({
      translationX: 0,
      translationY: 0,
      duration,
      mode: Clutter.AnimationMode.EASE_IN_OUT_QUAD,
      // A change of screen stops every animation where it is.
      onStopped: (finished: boolean) => { if (!finished) this.rest(); },
    });
  }

  private rest(): void {
    this.panel.remove_transition('translation-x');
    this.panel.remove_transition('translation-y');
    this.panel.translation_x = 0;
    this.panel.translation_y = 0;
  }

  /** The progressive blur keeps its size while a window is maximized: the window is above it. */
  updateFade(): void {
    const settings = this.deps.settings;
    this.fade?.sync(panelReservation(this.screen, settings.int('panel-height'), settings.bool('panel-floating'), settings.int('panel-edge-margin')), {
      enabled: settings.bool('panel-fade-blur'),
      radius: settings.int('panel-fade-blur-radius'),
      reach: settings.int('panel-fade-blur-reach'),
    });
  }

  /** The bar floats or not, or has another margin. */
  updateFrame(): void {
    this.place(true);
    this.updateFade();
    this.publishReservation();
    applyMetrics(this);
  }

  /** The background of the bar comes from the theme or not, with or without a blur. */
  updateBackground(): void {
    this.panel.set_style_class_name(panelClass(this.deps.settings.int('panel-background-mode')));
    setupBlur(this);
    applyMetrics(this);
  }

  /** Called by the panel service when a window is maximized on this monitor, or is not anymore. */
  setFlush(flush: boolean): void {
    if (this.flush === flush) return;
    this.flush = flush;
    this.updateFrame();
  }

  /**
   * Gives the work area its new size at once. GNOME Shell waits for the next frame, but the window that was just
   * maximized gets its size before that: it would keep the size of the old work area, away from the Dock.
   */
  private publishReservation(): void {
    if (!this.reservation?.get_stage()) return;
    this.reservation.get_allocation_box();
    (Main.layoutManager as any)._updateRegions?.();
  }

  private createCollapse(): void {
    const settings = this.deps.settings.settings;
    this.collapseButton = addButton(this, { iconName: 'pan-start-symbolic', accessibleName: 'Afficher les icônes repliées', visible: false });
    this.collapseButton.connect('clicked', () => {
      if (this.deps.layout.editing.get()) return;
      if (!settings.set_boolean('panel-collapsed', !settings.get_boolean('panel-collapsed')))
        Main.notifyError('G-Os', 'Impossible de modifier le repli de la barre supérieure.');
    });
    this.panel.add_child(this.collapseButton);
    const collapse = new PanelCollapse(createCollapseSlot, (id: string, slot: any, actor: any) => {
      for (const menu of new Set([actor.menu, actor.statusMenu, actor.statusMenuController?.menu])) menu?.close();
      if (id === 'clock') this.calendarMenu?.close();
      if (id === 'global-menu') for (const { menu } of this.globalMenu?.buttons ?? []) menu.close();
      const focus = global.stage.get_key_focus();
      if (focus && slot.contains(focus) && this.collapseButton.visible) this.collapseButton.grab_key_focus();
    }, () => this.room.queue());
    this.collapse = collapse;
    this.scope.add(() => collapse.destroy());
    this.scope.add(() => this.room.destroy());
    this.scope.add(this.deps.layout.editing.subscribe(() => syncCollapse(this)));
    this.scope.add(() => showFoldable(this, false));
  }

  private collectItems(): void {
    const entries: [string, any][] = [
      ...[...this.nativeItems].map(([id, state]) => [id, state.actor] as [string, any]),
      ['launcher', this.launcherButton.container],
      ['application', this.appButton.container],
      ['global-menu', this.globalMenuBox],
      ['clock', this.clockButton],
      ['search', this.searchButton],
      ['preferences', this.preferencesButton],
      ['notifications', this.notificationButton.container],
      ['gamemode', this.gameModeButton],
      ['collapse', this.collapseButton],
      ...[...this.indicators].map(([id, { button }]) => [id, button] as [string, any]),
      ...this.statusButtons.map((button) => [button.statusKind, button] as [string, any]),
      ['session', this.sessionButton.container],
    ];
    for (const [id, actor] of entries) if (actor) this.items.set(id, actor);
  }

  updateGameMode(): void {
    const count = this.deps.tray.gameMode.get();
    this.gameModeButton.visible = count > 0;
    const label = count === 1 ? 'GameMode actif — 1 jeu' : `GameMode actif — ${count} jeux`;
    this.gameModeButton.accessible_name = label;
    this.gameModeButton.tooltip_text = label;
  }

  destroy(): void {
    this.scope.dispose();
  }
}
