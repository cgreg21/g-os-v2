import { acceleratorLabel } from './accelerator-label.ts';

/** A row of a menu, whatever the application speaks (GTK, DBusMenu, accessibility). */
export interface MenuEntry {
  readonly kind: 'separator' | 'submenu' | 'item';
  readonly label: string;
  readonly enabled: boolean;
  readonly mark: '' | 'check' | 'radio';
  readonly accel: string;
  /** Content of a submenu. */
  readonly model?: any;
  /** Action GTK applications want switched on while the submenu is open: it is what fills it. */
  readonly openAction?: string;
  readonly action?: string;
  readonly target?: any;
}

/** Longest menu shown, and how deep sections can be nested. */
const MOST = 256;
const DEPTH = 8;

const text = (model: any, index: number, name: string): string => {
  const value = model.get_item_attribute_value(index, name, null)?.deep_unpack();
  return typeof value === 'string' ? value : '';
};
/** Removes the marks of the keyboard letters: `_File` is "File", `a__b` is "a_b". */
export const menuLabel = (model: any, index: number): string => text(model, index, 'label').replace(/_(_?)/g, '$1');
const enabledSubmenu = (model: any, index: number): boolean =>
  model.get_item_attribute_value(index, 'x-dbusmenu-enabled', null)?.deep_unpack() !== false;

export function splitAction(detailed: string): [group: string, name: string] {
  const dot = detailed.indexOf('.');
  return dot > 0 ? [detailed.slice(0, dot), detailed.slice(dot + 1)] : ['', ''];
}

export function isActionEnabled(group: any, action: string, target: any): boolean {
  if (!group?.has_action(action) || !group.get_action_enabled(action)) return false;
  const parameter = group.get_action_parameter_type(action);
  return parameter ? Boolean(target?.is_of_type(parameter)) : !target;
}

function markOf(model: any, index: number, group: any, action: string, target: any): MenuEntry['mark'] {
  const state = group.get_action_state(action);
  if (state?.get_type_string() === 'b') {
    if (!state.deep_unpack()) return '';
    return text(model, index, 'x-dbusmenu-toggle-type') === 'radio' ? 'radio' : 'check';
  }
  return target && state?.equal(target) ? 'radio' : '';
}

/** The rows of a menu, its sections joined with separators. */
export function readMenuEntries(model: any, groups: Readonly<Record<string, any>>): MenuEntry[] {
  const rows: MenuEntry[] = [];
  const separate = () => {
    if (rows.length && rows.at(-1)!.kind !== 'separator') rows.push({ kind: 'separator', label: '', enabled: true, mark: '', accel: '' });
  };
  const read = (section: any, depth: number) => {
    const count = section.get_n_items();
    for (let index = 0; index < count && rows.length < MOST; index++) {
      const nested = section.get_item_link(index, 'section');
      if (nested) {
        separate();
        if (depth < DEPTH) read(nested, depth + 1);
        separate();
        continue;
      }
      if (text(section, index, 'x-dbusmenu-type') === 'separator') {
        separate();
        continue;
      }
      const label = menuLabel(section, index);
      if (!label) continue;
      const submenu = section.get_item_link(index, 'submenu');
      if (submenu) {
        rows.push({ kind: 'submenu', label, enabled: enabledSubmenu(section, index), mark: '', accel: '', model: submenu, openAction: text(section, index, 'submenu-action') });
        continue;
      }
      const action = text(section, index, 'action');
      const target = section.get_item_attribute_value(index, 'target', null);
      const [prefix, name] = splitAction(action);
      const enabled = isActionEnabled(groups[prefix], name, target);
      rows.push({
        kind: 'item', label, enabled, action, target, mark: enabled ? markOf(section, index, groups[prefix], name, target) : '',
        accel: acceleratorLabel(text(section, index, 'accel')),
      });
    }
  };
  read(model, 0);
  while (rows.at(-1)?.kind === 'separator') rows.pop();
  return rows;
}

/** Changes when a menu has to be drawn again. */
export const entriesSignature = (rows: readonly MenuEntry[]): string =>
  JSON.stringify(rows.map(({ kind, label, enabled, mark, accel }) => [kind, label, enabled, mark, accel]));

export interface TopMenu {
  readonly key: string;
  readonly label: string;
  readonly enabled: boolean;
  readonly model: any;
  readonly openAction: string;
}

/** The menus of a menu bar, sections included. */
export function readTopMenus(menubar: any, most = 32): TopMenu[] {
  const menus: TopMenu[] = [];
  const read = (section: any, depth: number) => {
    for (let index = 0; index < section.get_n_items() && menus.length < most; index++) {
      const nested = section.get_item_link(index, 'section');
      if (nested) {
        if (depth < DEPTH) read(nested, depth + 1);
        continue;
      }
      const label = menuLabel(section, index);
      const model = section.get_item_link(index, 'submenu');
      if (label && model) menus.push({ key: `${menus.length}:${label}`, label, enabled: enabledSubmenu(section, index), model, openAction: text(section, index, 'submenu-action') });
    }
  };
  read(menubar, 0);
  return menus;
}
