import { scrollSteps, PowerDevices } from 'gnome-extension-framework/runtime';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { openSettingsPanel } from '../../core/services/apps.ts';
import { SoundStatusMenu } from './sound-menu.ts';
import { NetworkStatusMenu } from './network-menu.ts';
import { RadioStatusMenu } from './radio-menu.ts';
import { DisplayStatusMenu } from './display-menu.ts';
import { BatteryStatusMenu } from './battery-menu.ts';
import { DisplayScaleMenu } from './display-scale-menu.ts';
import { DisplayScaleService } from './display-scale-service.ts';
import { addButton, addPopupMenu } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';

/** What one step of the wheel changes in the volume and in the brightness. */
const SCROLL_STEP = 0.05;

const STATUS_BUTTONS = [
  ['wifi', 'network-wired-symbolic', 'Réseau'],
  ['bluetooth', 'bluetooth-active-symbolic', 'Bluetooth'],
  ['sound', 'audio-volume-high-symbolic', 'Son'],
  ['brightness', 'display-brightness-symbolic', 'Luminosité de l’écran'],
  ['scale', 'video-display-symbolic', 'Taille et orientation de l’écran'],
  ['battery', 'battery-good-symbolic', 'Batterie'],
] as const;

/** Quick Settings internals read by the status menus: the toggles of network, Bluetooth, power. */
export function quickSettings(): any {
  return (Main.panel.statusArea as any)?.quickSettings;
}

/** Network, Bluetooth, sound, brightness, scale and battery buttons, each with its own menu. */
export function createStatusButtons(bar: PanelBar): void {
  const { settings } = bar.deps;
  for (const [kind, iconName, accessibleName] of STATUS_BUTTONS) {
    const battery = kind === 'battery';
    const button = addButton(bar, {
      iconName, text: battery ? '' : null, labelClass: 'g-os-battery-level', labelVisible: battery && settings.bool('panel-show-battery-level'),
      accessibleName, styleClass: 'g-os-status-button', visible: settings.bool(`panel-show-${kind}`),
    });
    button.statusKind = kind;
    button.statusIcon = button.panelIcon;
    button.batteryLevelLabel = button.panelLabel;
    const menu = addPopupMenu(bar, button, 'g-os-menu-status', `g-os-status-menu-${kind}`);
    button.statusMenu = menu;
    button.statusController = createController(bar, button, menu);
    bar.scope.add(() => button.statusController?.destroy?.());
    button.connect('clicked', () => {
      if (!menu.isOpen) quickSettings()?.menu?.close();
      menu.toggle();
    });
    button.connect('popup-menu', () => {
      quickSettings()?.menu?.close();
      menu.open();
    });
    bar.statusButtons.push(button);
    bar.panel.add_child(button);
  }
}

/** The buttons and the battery level that are asked for, in a bar that is already there. */
export function syncStatusButtons(bar: PanelBar): void {
  const { settings } = bar.deps;
  for (const button of bar.statusButtons) {
    button.visible = settings.bool(`panel-show-${button.statusKind}`);
    if (button.statusKind === 'battery') button.statusController.setShowLevel(settings.bool('panel-show-battery-level'));
  }
}

/** Scrolling over a button of the bar changes what it stands for, up with the hand. */
function adjustByScrolling<T extends { adjust(change: number): void }>(button: St.Widget, controller: T): T {
  button.connect('scroll-event', (_actor, event) => {
    const steps = scrollSteps(event, Clutter, true);
    if (steps) controller.adjust(-steps * SCROLL_STEP);
    return Clutter.EVENT_STOP;
  });
  return controller;
}

function createController(bar: PanelBar, button: any, menu: PopupMenu.PopupMenu): any {
  const quick = quickSettings();
  const settingsPanel = (panel: string) => () => openSettingsPanel(panel);
  switch (button.statusKind) {
  case 'sound': {
    const controller = new SoundStatusMenu(menu, button.statusIcon, {
      control: Volume.getMixerControl(), openSettings: settingsPanel('sound'),
    } as any);
    return adjustByScrolling(button, controller);
  }
  case 'wifi': {
    const network = quick?._network;
    const toggles = [
      ['Wi-Fi', network?._wirelessToggle], ['Ethernet', network?._wiredToggle], ['VPN', network?._vpnToggle],
      ['Réseau mobile', network?._mobileToggle],
      ...(network?.quickSettingsItems ?? []).map((toggle: any) => [toggle.accessible_name ?? 'Réseau', toggle]),
    ].filter(([, toggle]) => Boolean(toggle));
    return new NetworkStatusMenu(menu, button.statusIcon, {
      toggles: toggles.map(([title, toggle]) => ({ title, toggle })), openSettings: settingsPanel('network'),
      getClient: () => network?._client, shareIcon: new Gio.FileIcon({ file: bar.deps.extension.dir.get_child('icons').get_child('qr-code-symbolic.svg') }),
      decorate: (panel: St.Widget) => syncGalleryBlur(panel, bar.deps.settings),
    } as any);
  }
  case 'bluetooth':
    return new RadioStatusMenu(menu, button.statusIcon, {
      toggle: quick?._bluetooth?.quickSettingsItems?.[0], title: 'Bluetooth',
      deviceChangeSignal: 'devices-changed', openSettings: settingsPanel('bluetooth'),
    } as any);
  case 'brightness':
    return adjustByScrolling(button, new DisplayStatusMenu(menu, {
      // Shell's declarations do not yet expose its native brightness manager.
      brightnessManager: (Main as any).brightnessManager, openSettings: settingsPanel('display'),
    } as any));
  case 'scale':
    return createScaleController(bar, menu, settingsPanel('display'));
  default:
    return new BatteryStatusMenu(menu, button.statusIcon, {
      powerToggle: quick?._system?._systemItem?.powerToggle ?? quick?._system?._systemItem?._powerToggle ??
        quick?._system?.quickSettingsItems?.[0]?.powerToggle,
      devices: new PowerDevices(Gio), levelLabel: button.batteryLevelLabel,
      showLevel: bar.deps.settings.bool('panel-show-battery-level'), profiles: quick?._powerProfiles?._powerProfilesToggle,
      openSettings: settingsPanel('power'),
    } as any);
  }
}

function createScaleController(bar: PanelBar, menu: PopupMenu.PopupMenu, openSettings: () => void): any {
  let controller: DisplayScaleMenu | undefined;
  const service = new DisplayScaleService(() => controller?.refresh());
  controller = new DisplayScaleMenu(menu, {
    monitor: { index: bar.screen.index, x: bar.screen.x, y: bar.screen.y, width: bar.screen.width, height: bar.screen.height },
    scale: global.display.get_monitor_scale(bar.screen.index),
    getState: () => service.getState() ?? { serial: 0, monitors: [], logicalMonitors: [], properties: {} },
    refreshState: () => service.refresh(),
    applyScale: (connector: string, scale: number) => service.apply(connector, scale),
    turn: (connector: string, transform: number) => service.turn(connector, transform),
    openSettings,
    rotation: bar.deps.rotation,
  } as any);
  void service.refresh();
  bar.scope.add(() => service.destroy());
  return controller;
}
