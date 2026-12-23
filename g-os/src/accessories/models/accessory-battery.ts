/** The batteries of the accessories, and when to tell that one is low. Plain data, so it can be tested with Node. */

/** What is read from a device of UPower. */
export interface AccessoryDevice {
  readonly path: string;
  /** The kind of device, as UPower numbers them. */
  readonly kind: number;
  readonly model: string;
  readonly percentage: number;
  readonly charging: boolean;
}

/** [name, icon] by kind of device. */
const KINDS: Readonly<Record<number, readonly [string, string]>> = {
  5: ['Souris', 'input-mouse-symbolic'],
  6: ['Clavier', 'input-keyboard-symbolic'],
  8: ['Téléphone', 'phone-symbolic'],
  10: ['Tablette', 'tablet-symbolic'],
  12: ['Manette', 'input-gaming-symbolic'],
  13: ['Stylet', 'input-tablet-symbolic'],
  14: ['Pavé tactile', 'input-touchpad-symbolic'],
  17: ['Casque', 'audio-headset-symbolic'],
  18: ['Enceinte', 'audio-speakers-symbolic'],
  19: ['Casque', 'audio-headphones-symbolic'],
};
/** The mains, an uninterruptible power supply and a screen. */
const NOT_ACCESSORIES = [1, 3, 4];

/** A battery that does not power the computer. */
export function isAccessory(kind: number, powersComputer: boolean): boolean {
  return !powersComputer && !NOT_ACCESSORIES.includes(kind);
}

/** The name and the icon of a kind of accessory. */
export const accessoryKind = (kind: number): readonly [string, string] => KINDS[kind] ?? ['Accessoire', 'battery-low-symbolic'];

export function alertOf({ kind, model, percentage }: AccessoryDevice): { title: string; body: string; icon: string } {
  const [name, icon] = accessoryKind(kind);
  const level = `${Math.round(percentage)} % de batterie`;
  return { title: `${name} à recharger bientôt`, body: model.trim() ? `${model.trim()} : ${level}` : level, icon };
}

/** How far above the limit a battery must climb before it can be told low again. */
const MARGIN = 5;

/** Tells once that a battery is low, until it is charged. */
export class LowBatteries {
  private readonly told = new Set<string>();

  /** Whether the user has to be told now. */
  update({ path, percentage, charging }: AccessoryDevice, limit: number): boolean {
    if (charging || percentage > limit + MARGIN) {
      this.told.delete(path);
      return false;
    }
    // A device that has just connected may not know its level yet: it says 0.
    if (percentage <= 0 || percentage > limit || this.told.has(path)) return false;
    this.told.add(path);
    return true;
  }
}
