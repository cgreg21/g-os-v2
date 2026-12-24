import Gio from 'gi://Gio';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import { type PowerDevice, PowerDevices, ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { alertOf, isAccessory, LowBatteries } from '../models/accessory-battery.ts';

const ENABLED = 'accessory-battery-alert';
const LEVEL = 'accessory-battery-level';

/** The states of a battery that is charging, and of one that is full. */
const CHARGED = [1, 4];

/** Outside the service: locking the screen stops the extension, and must not repeat an alert. */
const low = new LowBatteries();

/** Tells that the battery of a mouse, a keyboard, a headset… gets low, before GNOME does. */
export class AccessoryBatteryService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED, LEVEL], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) return;
    const devices = new PowerDevices(Gio);
    active.add(() => devices.dispose());
    // Also when a device is added.
    devices.connect('changed', (_devices, device) => this.check(device));
  }

  private check({ path, kind, model, percentage, state, power_supply }: PowerDevice): void {
    if (!isAccessory(kind, power_supply)) return;
    const charging = CHARGED.includes(state);
    const accessory = { path, kind, model: model ?? '', percentage, charging };
    if (!low.update(accessory, this.settings.int(LEVEL))) return;
    const { title, body, icon } = alertOf(accessory);
    const source = MessageTray.getSystemSource();
    source.addNotification(new MessageTray.Notification({ source, title, body, iconName: icon }));
  }
}
