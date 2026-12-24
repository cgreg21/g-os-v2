import Gio from 'gi://Gio';
import { gioIcon } from 'gnome-extension-framework/ui';
import { lookupApp } from '../../core/services/apps.ts';

/** The icons the themes do not have. */
const OWN_ICONS: ReadonlySet<string> = new Set(['cpu-symbolic', 'ram-symbolic']);

/** The icons of the details: the ones of g-os, of an application or of the theme. */
export const detailIcon = (dir: Gio.File) => (name: string): Gio.Icon => (OWN_ICONS.has(name)
  ? new Gio.FileIcon({ file: dir.get_child('icons').get_child(`${name}.svg`) }) : lookupApp(name)?.get_icon() ?? gioIcon(name));
