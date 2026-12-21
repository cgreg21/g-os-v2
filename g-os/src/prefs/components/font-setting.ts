import Pango from 'gi://Pango';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** A sample of the top bar's text, drawn in the chosen family. */
export const FONT_SAMPLE = 'Aa Bb Cc 0123456789 · Lun. 20 déc. 14:32';

/** A font family, stored as its name; empty means "use the theme font". */
@Component({selector: 'g-os-font-setting', templateUrl: './font-setting.gtpl'})
export class FontSetting {
  readonly m = input.required<PrefsModel>();
  readonly key = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly sample = FONT_SAMPLE;

  family(): string {
    return String(this.m().s[this.key()] ?? '');
  }

  /** The description the button shows: its family only, since the size comes from the bar's text scale. */
  fontDesc(): Pango.FontDescription {
    const description = new Pango.FontDescription();
    if (this.family()) description.set_family(this.family());
    return description;
  }

  setFamily(description: Pango.FontDescription | null): void {
    this.m().s[this.key()] = description?.get_family() ?? '';
  }

  reset(): void {
    this.m().s[this.key()] = '';
  }

  /** The preview is drawn with the chosen family, or with the theme font when none is chosen. */
  previewAttributes(): Pango.AttrList {
    const attributes = new Pango.AttrList();
    if (this.family()) attributes.insert(Pango.attr_family_new(this.family()));
    attributes.insert(Pango.attr_scale_new(1.25));
    return attributes;
  }
}
