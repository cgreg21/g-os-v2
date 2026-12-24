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
import { quickSettings } from './status-buttons.ts';
import type { PanelBar } from './panel-bar.ts';

const NO_MEDIA = { playerCount: 0, canPlay: false, playing: false, title: '' };

/** Optional indicators: microphone, VPN, do not disturb, anti-sleep, drives, media, system, weather, timers… */
export function createIndicators(bar: PanelBar): void {
  const { settings, data, extensions } = bar.deps;
  const cleanup = new ResourceScope();
  bar.scope.add(() => cleanup.dispose());
  const quick = quickSettings();
  const context: IndicatorContext = {
    St, Clutter, PopupMenu, Gio, GLib, cleanup, settings: settings.settings,
    enabled: (id: string) => settings.bool(`panel-show-${id}`),
    create: (id: string, title: string, iconName: string) => {
      const button = addMenuButton(bar, { iconName, text: '', labelVisible: false, accessibleName: title, visible: false }, 'g-os-menu-status');
      const label = button.panelLabel;
      button.panelLabel = null;
      bar.panel.add_child(button);
      bar.indicators.set(id, button);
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
