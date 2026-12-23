/** Devices, texts and colours of the batteries widget, kept apart from GJS so they can be tested with Node. */

/** Kinds of device shown with an icon and a name. */
export type DeviceKind =
  | 'laptop' | 'headset' | 'headphones' | 'speakers' | 'phone' | 'tablet' | 'mouse' | 'touchpad' | 'keyboard' | 'gamepad' | 'pen' | 'other';

/** One battery as shown by the widget. */
export interface BatteryDevice {
  readonly key: string;
  readonly name: string;
  readonly kind: DeviceKind;
  readonly icon: string;
  readonly percentage: number;
  readonly charging: boolean;
  readonly fullyCharged: boolean;
}

/** The raw properties read from a UPower device. */
export interface RawDevice {
  readonly path: string;
  readonly type: number;
  readonly isPresent: boolean;
  readonly isRechargeable: boolean;
  readonly percentage: number;
  readonly state: number;
  readonly model: string;
  /** Whether the battery powers the computer itself. */
  readonly powerSupply: boolean;
}

/** Values of the `configuration` fields declared in widget.json. */
export interface BatteriesConfig {
  readonly style: 'Barres' | 'Anneaux' | 'Liste';
  readonly computer: boolean;
  readonly percent: boolean;
  readonly 'ring-size': number;
  readonly 'text-size': number;
  readonly color: string;
  readonly 'accent-color': string;
  readonly 'low-color': string;
  readonly [key: string]: string | number | boolean;
}

export const LOW_LEVEL = 20;

const KIND_OF_TYPE: Record<number, DeviceKind> = {
  5: 'mouse',
  6: 'keyboard',
  8: 'phone',
  10: 'tablet',
  12: 'gamepad',
  13: 'pen',
  14: 'touchpad',
  17: 'headset',
  18: 'speakers',
  19: 'headphones',
};

const ICON_OF_KIND: Record<DeviceKind, string> = {
  laptop: 'computer-symbolic',
  headset: 'audio-headset-symbolic',
  headphones: 'audio-headphones-symbolic',
  speakers: 'audio-speakers-symbolic',
  phone: 'phone-symbolic',
  tablet: 'tablet-symbolic',
  mouse: 'input-mouse-symbolic',
  touchpad: 'input-touchpad-symbolic',
  keyboard: 'input-keyboard-symbolic',
  gamepad: 'input-gaming-symbolic',
  pen: 'input-tablet-symbolic',
  other: 'battery-symbolic',
};

const LABEL_OF_KIND: Record<DeviceKind, string> = {
  laptop: 'Ordinateur',
  headset: 'Casque',
  headphones: 'Casque',
  speakers: 'Enceinte',
  phone: 'Téléphone',
  tablet: 'Tablette',
  mouse: 'Souris',
  touchpad: 'Pavé tactile',
  keyboard: 'Clavier',
  gamepad: 'Manette',
  pen: 'Stylet',
  other: 'Batterie',
};

const ORDER = Object.keys(ICON_OF_KIND) as DeviceKind[];

/** UPower device states: 1 charging, 4 fully charged. */
const STATE_CHARGING = 1;
const STATE_FULLY_CHARGED = 4;

/** The line power, an uninterruptible power supply and a screen. */
const NOT_SHOWN = [1, 3, 4];

/**
 * Whether a UPower device is a battery to show: present, and not the display device, which sums up the others.
 * An accessory may have batteries to replace rather than to charge.
 */
export function isBatteryDevice(device: RawDevice): boolean {
  return device.isPresent && (device.isRechargeable || !device.powerSupply) && !NOT_SHOWN.includes(device.type)
    && !device.path.endsWith('/DisplayDevice');
}

export function kindOf(device: RawDevice): DeviceKind {
  if (device.powerSupply) return 'laptop';
  return KIND_OF_TYPE[device.type] ?? 'other';
}

/** The name of a device: its model when UPower gives one, else its kind. */
export function nameOf(device: RawDevice, kind: DeviceKind): string {
  const model = device.model.trim();
  return model || LABEL_OF_KIND[kind];
}

/** Converts the raw devices into the shown batteries: the laptop first when it is wanted, then the others by kind and name. */
export function batteriesOf(devices: readonly RawDevice[], computer = true): BatteryDevice[] {
  return devices
    .filter(isBatteryDevice)
    .map((device) => {
      const kind = kindOf(device);
      return {
        key: device.path,
        name: nameOf(device, kind),
        kind,
        icon: ICON_OF_KIND[kind],
        percentage: Math.max(0, Math.min(100, Math.round(device.percentage))),
        charging: device.state === STATE_CHARGING,
        fullyCharged: device.state === STATE_FULLY_CHARGED,
      };
    })
    .filter(({ kind }) => computer || kind !== 'laptop')
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name));
}

export function isLow(battery: BatteryDevice): boolean {
  return !battery.charging && battery.percentage <= LOW_LEVEL;
}

/** The colour of the charge: the low colour when the battery is low and not charging. */
export function chargeColor(battery: BatteryDevice, accent: string, low: string): string {
  return isLow(battery) ? low : accent;
}

/** The text under a battery: the level, with a sign when it charges. */
export function percentText(battery: BatteryDevice): string {
  const prefix = battery.charging ? '⚡ ' : '';
  return `${prefix}${battery.percentage} %`;
}

export function textStyle(size: number, color: string, bold: boolean): string {
  return `font-size: ${Math.max(1, Math.round(size))}px; color: ${color}; font-weight: ${bold ? 'bold' : 'normal'};`;
}
