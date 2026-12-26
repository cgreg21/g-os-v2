import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { activateApp, openSettingsPanel } from '../../core/services/apps.ts';
import { applyPanelButtonMetrics } from '../models/panel-button-metrics.ts';
import { createNativeIndicators } from './native-indicators.ts';
import { createUtilityIndicators } from '../models/utility-indicators.ts';
import { createDataIndicators } from './data-indicators.ts';
import { windowShare } from '../models/workspace-tiles.ts';
import type { IndicatorContext } from '../models/indicator-types.ts';
import { detailIcon } from '../../widget-details/services/detail-icon.ts';
import { addMenuButton } from './buttons.ts';
import { attachLayoutItem, reloadLayout } from './layout.ts';
import { EXTRA_PANEL_INDICATORS } from '../models/indicator-types.ts';
import { applyMetrics } from '../models/metrics.ts';
import { quickSettings } from './status-buttons.ts';
import type { PanelBar } from './panel-bar.ts';

const NO_MEDIA = { playerCount: 0, canPlay: false, playing: false, title: '' };

/** What an indicator is made from; null when it is not asked for. */
function indicatorKey(bar: PanelBar, id: string): string | null {
  const { settings } = bar.deps;
  if (!settings.bool(`panel-show-${id}`)) return null;
  return id === 'weather' ? settings.string('panel-weather-location') : '';
}

/** Optional indicators: microphone, VPN, do not disturb, anti-sleep, drives, media, system, weather, timers… */
export function createIndicators(bar: PanelBar): void {
  bar.scope.add(() => {
    for (const { scope } of bar.indicators.values()) scope.dispose();
  });
  for (const { id } of EXTRA_PANEL_INDICATORS) createIndicator(bar, id);
}

/** Makes and removes the indicators whose setting has changed, in a bar that is already there. */
export function syncIndicators(bar: PanelBar): void {
  let changed = false;
  for (const { id } of EXTRA_PANEL_INDICATORS) {
    const present = bar.indicators.get(id);
    if ((present?.key ?? null) === indicatorKey(bar, id)) continue;
    changed = true;
    if (present) {
      bar.indicators.delete(id);
      bar.items.delete(id);
      present.scope.dispose();
      // Destroying the button also releases its menu, its place and its drag source.
      present.button.destroy();
    }
    createIndicator(bar, id);
    const button = bar.indicators.get(id)?.button;
    if (!button) continue;
    bar.items.set(id, button);
    attachLayoutItem(bar, id, button);
  }
  if (!changed) return;
  reloadLayout(bar);
  applyMetrics(bar);
}

function createIndicator(bar: PanelBar, wanted: string): void {
  const key = indicatorKey(bar, wanted);
  if (key === null) return;
  const { settings, data, extensions } = bar.deps;
  const cleanup = new ResourceScope();
  const quick = quickSettings();
  const context: IndicatorContext = {
    St, Clutter, PopupMenu, Gio, GLib, cleanup, settings: settings.settings,
    enabled: (id: string) => id === wanted,
    create: (id: string, title: string, iconName: string) => {
      const button = addMenuButton(bar, { iconName, text: '', labelVisible: false, accessibleName: title, visible: false }, 'g-os-menu-status');
      const label = button.panelLabel;
      button.panelLabel = null;
      bar.panel.add_child(button);
      bar.indicators.set(id, { button, key, scope: cleanup });
      return {
        button, menu: button.menu,
        setVisible: (visible: boolean) => {
          button.visible = visible;
          if (!visible) button.menu.close();
        },
        setIcon: (name: string) => { button.panelIcon.icon_name = name; },
        setLabel: (text: string) => {
          const visible = Boolean(text);
          const changed = label.visible !== visible;
          label.text = text;
          label.visible = visible;
          button.panelLabel = visible ? label : null;
          if (changed && bar.metrics) applyPanelButtonMetrics(button, bar.metrics);
        },
        setAccessibleName: (text: string) => { button.accessible_name = text; },
      };
    },
    openSettings: (panel: string) => openSettingsPanel(panel),
    notify: (title: string, body: string) => Main.notify(title, body),
    notifyError: (title: string, body: string) => Main.notifyError(title, body),
    mixer: Volume.getMixerControl(),
    vpnToggle: quick?._network?._vpnToggle,
    powerProfiles: quick?._powerProfiles?._powerProfilesToggle,
    seat: (global.stage as any).get_context().get_backend().get_default_seat(),
    workspaceManager: global.workspace_manager,
    namedWorkspaces: bar.deps.workspaces.named,
    workspaceWindows: (index: number) => (global.workspace_manager.get_workspace_by_index(index)?.list_windows() ?? [])
      .filter((window) => !window.minimized && !window.skip_taskbar)
      .flatMap((window) => windowShare(window.get_frame_rect(), bar.screen) ?? []),
    openPreferences: () => bar.deps.extension.openPreferences(),
    openApp: (id: string) => activateApp(id),
    icon: detailIcon(bar.deps.extension.dir),
    timestamp: () => global.get_current_time(),
    media: {
      state: () => (extensions.has('media') ? extensions.get('media').state() : NO_MEDIA) as any,
      action: (action: string) => extensions.has('media') && extensions.get('media').action(action),
      subscribe: (callback: () => void) => (extensions.has('media') ? extensions.get('media').subscribe(callback) : () => {}),
    },
  } as any;
  createNativeIndicators(context);
  createUtilityIndicators(context, data.utility);
  createDataIndicators(context, data.data);
}
