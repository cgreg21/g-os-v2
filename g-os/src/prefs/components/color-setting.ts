import Gdk from 'gi://Gdk?version=4.0';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {formatCustomColor, parseCustomColor} from '../../common/services/custom-color.ts';

/** A colour with transparency, stored as #rrggbbaa; empty means the default colour, most often the one of the theme. */
@Component({selector: 'g-os-color-setting', templateUrl: './color-setting.gtpl'})
export class ColorSetting {
  readonly m = input.required<PrefsModel>();
  readonly key = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  /** False while the background uses the theme or no background: the colour has no effect then. */
  readonly active = input<boolean>(true);
  /** The colour shown, and proposed by the dialog, while the theme's is used. */
  readonly initial = input<string>('#00000000');

  color(): Gdk.RGBA {
    const rgba = new Gdk.RGBA();
    const custom = parseCustomColor(this.m().s[this.key()]);
    rgba.parse(custom ? formatCustomColor(custom) : this.initial());
    return rgba;
  }

  isCustom(): boolean {
    return parseCustomColor(this.m().s[this.key()]) !== null;
  }

  setColor(color: Gdk.RGBA): void {
    this.m().s[this.key()] = formatCustomColor({
      red: color.red * 255, green: color.green * 255, blue: color.blue * 255, alpha: color.alpha * 255,
    });
  }

  reset(): void {
    this.m().s[this.key()] = '';
  }
}
