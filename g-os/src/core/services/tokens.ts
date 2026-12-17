import { InjectionToken } from 'gnome-extension-framework/runtime';
import type Gio from 'gi://Gio';

/** What services need from the Extension object. */
export interface ExtensionInfo {
  readonly uuid: string;
  /** Install folder of the extension. */
  readonly path: string;
  readonly dir: Gio.File;
  readonly metadata: Readonly<Record<string, unknown>>;
  getSettings(): Gio.Settings;
  openPreferences(): void;
}

export const EXTENSION = new InjectionToken<ExtensionInfo>('g-os extension');
