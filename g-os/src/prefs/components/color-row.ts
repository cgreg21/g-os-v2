import type Gdk from 'gi://Gdk?version=4.0';
import {Component, input, model} from 'gnome-extension-framework/runtime';
import {colorText, gdkColor, sameColor} from '../services/gdk-values.ts';

/** The colour picker of every page and widget: a colour with transparency, stored as #rrggbbaa. */
@Component({selector: 'g-os-color-row', templateUrl: './color-row.gtpl'})
export class ColorRow {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly sensitive = input(true);
  readonly value = model('');
  /** The value the reset button puts back; empty means the colour of the theme. */
  readonly fallback = input('');
  /** The colour shown, and proposed by the dialog, while the value is empty. */
  readonly initial = input('#00000000');

  color(): Gdk.RGBA {
    return gdkColor(this.value(), this.initial());
  }

  isCustom(): boolean {
    return !sameColor(this.value(), this.fallback());
  }

  setColor(color: Gdk.RGBA): void {
    this.value.set(colorText(color));
  }

  reset(): void {
    this.value.set(this.fallback());
  }
}
