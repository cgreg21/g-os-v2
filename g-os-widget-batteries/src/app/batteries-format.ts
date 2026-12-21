/** Devices, texts and colours of the batteries widget, kept apart from GJS so they can be tested with Node. */

/** Kinds of device shown with an icon and a name. */
export type DeviceKind = 'laptop' | 'phone' | 'headset' | 'mouse' | 'keyboard' | 'tablet' | 'other';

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
  readonly nativePath: string;
}

/** Values of the `configuration` fields declared in widget.json. */
export interface BatteriesConfig {
  readonly style: 'Anneaux' | 'Liste';
  readonly 'ring-size': number;
  readonly 'text-size': number;
  readonly color: string;
  readonly 'accent-color': string;
  readonly 'low-color': string;
  readonly [key: string]: string | number | boolean;
}

export const LOW_LEVEL = 20;

const KIND_OF_TYPE: Record<number, DeviceKind> = {
  5: 'mouse', 14: 'mouse',
  6: 'keyboard', 12: 'keyboard',
  8: 'phone',
  10: 'tablet',
  17: 'headset', 18: 'headset', 19: 'headset',
};

const ICON_OF_KIND: Record<DeviceKind, string> = {
  laptop: 'computer-symbolic',
  phone: 'phone-symbolic',
  headset: 'audio-headphones-symbolic',
  mouse: 'input-mouse-symbolic',
  keyboard: 'input-keyboard-symbolic',
  tablet: 'computer-symbolic',
  other: 'battery-symbolic',
};

const LABEL_OF_KIND: Record<DeviceKind, string> = {
  laptop: 'Ordinateur',
  phone: 'Téléphone',
  headset: 'Casque',
  mouse: 'Souris',
  keyboard: 'Clavier',
  tablet: 'Tablette',
  other: 'Batterie',
};

/** UPower device states: 1 charging, 4 fully charged. */
const STATE_CHARGING = 1;
const STATE_FULLY_CHARGED = 4;

/** Whether a UPower device is a battery to show: present, rechargeable, and not the line power (type 1) or the display device. */
export function isBatteryDevice(device: RawDevice): boolean {
  return device.isPresent && device.isRechargeable && device.type !== 1 && !device.path.endsWith('/DisplayDevice');
}

export function kindOf(device: RawDevice): DeviceKind {
  // A battery of the machine itself: a laptop battery is type 2 and has a native path such as BAT0.
  if (device.type === 2 && /^BAT/i.test(device.nativePath)) return 'laptop';
  return KIND_OF_TYPE[device.type] ?? 'other';
}

/** The name of a device: its model when UPower gives one, else its kind. */
export function nameOf(device: RawDevice, kind: DeviceKind): string {
  const model = device.model.trim();
  return model || LABEL_OF_KIND[kind];
}

/** Converts the raw devices into the shown batteries: the laptop first, then the others by name. */
export function batteriesOf(devices: readonly RawDevice[]): BatteryDevice[] {
  const order: Record<DeviceKind, number> = { laptop: 0, headset: 1, phone: 2, tablet: 3, mouse: 4, keyboard: 5, other: 6 };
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
    .sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name));
}

/** The colour of the charge: the low colour when the battery is low and not charging. */
export function chargeColor(battery: BatteryDevice, accent: string, low: string): string {
  return !battery.charging && battery.percentage <= LOW_LEVEL ? low : accent;
}

/** The text under a battery: the level, with a sign when it charges. */
export function percentText(battery: BatteryDevice): string {
  const prefix = battery.charging ? '⚡ ' : '';
  return `${prefix}${battery.percentage} %`;
}

export function textStyle(size: number, color: string, bold: boolean): string {
  return `font-size: ${Math.max(1, Math.round(size))}px; color: ${color}; font-weight: ${bold ? 'bold' : 'normal'};`;
}

export const SCALE_MIN = 0.3;
export const SCALE_MAX = 4;
/** Padding of the root element, from widget.css (8px on each side). */
export const ROOT_PADDING = 16;

/**
 * Scale that fits the content in the allocated size.
 * `naturalSize` is the content's preferred size at `currentScale` (padding included), `allocated` the actor's size.
 */
export function fitScale(naturalSize: {width: number; height: number}, allocated: {width: number; height: number}, currentScale: number): number | null {
  const contentW = (naturalSize.width - ROOT_PADDING) / currentScale;
  const contentH = (naturalSize.height - ROOT_PADDING) / currentScale;
  const availW = allocated.width - ROOT_PADDING;
  const availH = allocated.height - ROOT_PADDING;
  if (contentW <= 0 || contentH <= 0 || availW <= 0 || availH <= 0) return null;
  const fitted = Math.min(availW / contentW, availH / contentH);
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, fitted));
}
