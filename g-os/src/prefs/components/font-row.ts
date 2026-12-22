import {Component, input, model} from 'gnome-extension-framework/runtime';

/** The font picker of every page and widget: a font family, stored as its name; empty means the theme font. */
@Component({selector: 'g-os-font-row', templateUrl: './font-row.gtpl'})
export class FontRow {
  readonly title = input.required<string>();
  readonly subtitle = input('Police du thème si aucune n’est choisie.');
  readonly sensitive = input(true);
  readonly value = model('');
  /** The value the reset button puts back. */
  readonly fallback = input('');

  reset(): void {
    this.value.set(this.fallback());
  }
}
