import Gio from 'gi://Gio';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { createPowerDeviceClient } from '../../common/services/power-devices.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { alertOf, isAccessory, LowBatteries } from '../models/accessory-battery.ts';

const ENABLED = 'accessory-battery-alert';
const LEVEL = 'accessory-battery-level';

/** The states of a battery that is charging, and of one that is full. */
const CHARGED = [1, 4];

/** What is used of a device of `createPowerDeviceClient`. */
interface PowerDevice {
  readonly kind: number;
  readonly power_supply: boolean;
  readonly percentage: number;
  readonly state: number;
  readonly model: string;
  get_object_path(): string;
  connect(signal: string, callback: () => void): number;
  disconnect(id: number): void;
}

/** Outside the service: locking the screen stops the extension, and must not repeat an alert. */
const low = new LowBatteries();

/** Tells that the battery of a mouse, a keyboard, a headset… gets low, before GNOME does. */
export class AccessoryBatteryService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  private readonly devices = new Map<string, ResourceScope>();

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
    active.add(() => {
      for (const device of this.devices.values()) device.dispose();
      this.devices.clear();
    });
    const client = createPowerDeviceClient(Gio);
    active.add(() => client.dispose());
    active.connect(client, 'device-added', (_client: unknown, device: unknown) => this.follow(device as PowerDevice));
    active.connect(client, 'device-removed', (_client: unknown, path: unknown) => this.forget(path as string));
    for (const device of client.get_devices2()) this.follow(device);
  }

  private follow(device: PowerDevice): void {
    const path = device.get_object_path();
    if (this.devices.has(path) || !isAccessory(device.kind, device.power_supply)) return;
    const scope = new ResourceScope();
    this.devices.set(path, scope);
    for (const name of ['notify::percentage', 'notify::state']) scope.connect(device, name, () => this.check(path, device));
    this.check(path, device);
  }

  private forget(path: string): void {
    this.devices.get(path)?.dispose();
    this.devices.delete(path);
  }

  private check(path: string, device: PowerDevice): void {
    const { kind, model, percentage, state } = device;
    const charging = CHARGED.includes(state);
    const accessory = { path, kind, model: model ?? '', percentage, charging };
    if (!low.update(accessory, this.settings.int(LEVEL))) return;
    const { title, body, icon } = alertOf(accessory);
    const source = MessageTray.getSystemSource();
    source.addNotification(new MessageTray.Notification({ source, title, body, iconName: icon }));
  }
}
