import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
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
import { adoptNativeItems, restoreNativeItems } from './native-items.ts';
import { initializeLayout } from './layout.ts';
import { syncTrayItems } from './tray-items.ts';
import { syncBackgroundItems } from './background-items.ts';
import { applyMetrics, setupBlur } from '../models/metrics.ts';
import { createPanelBox, createPanelSpacer } from '../components/panel-frame.ts';
import { createCollapseSlot } from '../components/collapse-slot.ts';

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
  readonly indicators = new Map<string, any>();
  readonly statusButtons: any[] = [];
  nativeItems = new Map<string, { actor: any; parent: any; index: number }>();
  metrics: any = null;
  layout: string[] = [];
  zones: Map<string, { zone: any; content: any }> | null = null;
  collapse: PanelCollapse | null = null;
  dragState: any = null;
  dragPreview: any = null;
  dropZone: any = null;
  blurTheme: St.BoxLayout | null = null;
  launcherIcon: any;
  launcherButton: any;
  appLabel: any;
  appButton: any;
  globalMenu: any = null;
  globalMenuBox: any = null;
  globalMenuRegistrar: unknown = null;
  clock: any;
  clockButton: any;
  calendarMenu: PopupMenu.PopupMenu | null = null;
  notificationButton: any;
  notificationController: any;
  searchButton: any;
  preferencesButton: any;
  gameModeButton: any;
  collapseButton: any;
  sessionButton: any;
  /** Set by the panel service: closes the calendars of the other monitors, and publishes collapsible icons. */
  closeOtherCalendars: ((bar: PanelBar) => void) | undefined;
  publishDetected: () => void = () => {};

  constructor(readonly screen: Screen, readonly deps: PanelDependencies) {
    const settings = deps.settings;
    // With panel-style, GNOME Shell's native panel classes let the active theme supply background, colors and borders.
    this.panel = createPanelBox({ height: settings.int('panel-height'), reactive: true,
      styleClass: settings.bool('panel-style') ? 'g-os-secondary-panel panel g-os-panel' : 'g-os-secondary-panel' });
    // Released last: panel controls are destroyed while the panel is still on stage, then it leaves the chrome.
    this.scope.add(() => {
      if (this.panel.get_parent()) Main.layoutManager.removeChrome(this.panel);
      this.panel.destroy();
    });
    this.scope.add(() => {
      for (const child of this.panel.get_children()) child.destroy();
    });
    this.scope.add(() => restoreNativeItems(this));
    this.build();
  }

  dnd() {
    return this.deps.layout.dnd(this.screen.id);
  }

  /** Registers a menu with the Shell menu manager until the bar is destroyed. */
  trackMenu(menu: PopupMenu.PopupMenu): void {
    Main.panel.menuManager.addMenu(menu);
    this.scope.add(() => {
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
    this.searchButton.connect('clicked', () => Main.overview.focusSearch());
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
    applyMetrics(this);
    this.panel.set_position(this.screen.x, this.screen.y);
    this.panel.set_width(this.screen.width);
    Main.layoutManager.addChrome(this.panel, { affectsStruts: true, trackFullscreen: true });
    setupBlur(this);
    applyMetrics(this);
  }

  private createCollapse(): void {
    const settings = this.deps.settings.settings;
    this.collapseButton = addButton(this, { iconName: 'pan-start-symbolic', accessibleName: 'Afficher les icônes repliées', visible: false });
    this.collapseButton.connect('clicked', () => {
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
    });
    this.collapse = collapse;
    this.scope.add(() => collapse.destroy());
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
      ...this.indicators,
      ...this.statusButtons.map((button) => [button.statusKind, button] as [string, any]),
      ['session', this.sessionButton.container],
    ];
    for (const [id, actor] of entries) if (actor) this.items.set(id, actor);
  }

  updateGameMode(): void {
    const count = this.deps.tray.gameModeMonitor?.clientCount() ?? 0;
    this.gameModeButton.visible = count > 0;
    const label = count === 1 ? 'GameMode actif — 1 jeu' : `GameMode actif — ${count} jeux`;
    this.gameModeButton.accessible_name = label;
    this.gameModeButton.tooltip_text = label;
  }

  destroy(): void {
    this.scope.dispose();
  }
}
