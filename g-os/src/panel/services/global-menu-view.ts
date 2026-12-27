import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { createScrollBox } from 'gnome-extension-framework/ui';
import { addMenuAccel } from '../components/menu-accel.ts';
import { createPanelButton } from '../components/panel-button.ts';
import { alignMenuRows } from '../models/menu-rows.ts';
import { entriesSignature, isActionEnabled, readMenuEntries, splitAction, type MenuEntry, type TopMenu } from '../models/menu-entries.ts';
import { applyNativeMenuTheme } from '../models/menu-theme.ts';
import { applyPanelButtonMetrics } from '../models/panel-button-metrics.ts';

export interface GlobalMenuViewOptions {
  readonly container: St.BoxLayout;
  readonly menuManager: any;
  readonly uiGroup: Clutter.Actor;
  readonly stylePrefix: string;
  readonly getButtonMetrics: () => any;
  /** The buttons have changed: the bar shares its room again. */
  readonly onChange?: () => void;
}

/** A popup and the rows drawn in it. The rows are read again at each opening, and drawn again only if they changed. */
interface Popup {
  readonly menu: any;
  model: any;
  openAction: string;
  rows: MenuEntry[];
  signature: string;
  submenus: Map<number, Popup>;
  /** The rows, when they do not come from the model. */
  readonly entries?: () => MenuEntry[];
}
interface Button extends Popup {
  readonly button: any;
  readonly key: string;
  readonly title: string;
  readonly enabled: boolean;
}

const MARKS = { check: PopupMenu.Ornament.CHECK, radio: PopupMenu.Ornament.DOT } as const;

/** The buttons of the global menu in a bar, and their popups. Nothing is drawn in a popup before it opens. */
export class GlobalMenuView {
  buttons: Button[] = [];
  private groups: Readonly<Record<string, any>> = {};
  private shape = '';
  /** How many menus have their own button; the others are in `more`. */
  private kept = Infinity;
  private readonly more: Button;

  constructor(private readonly options: GlobalMenuViewOptions) {
    options.container.hide();
    this.more = this.createButton({ key: '', label: 'Autres menus', enabled: true, model: {}, openAction: '' }, 'view-more-horizontal-symbolic', () => this.buttons
      .slice(this.kept).map(({ title, enabled, model, openAction }) => ({ kind: 'submenu', label: title, enabled, mark: '', accel: '', model, openAction })));
    this.more.button.hide();
  }

  get all(): readonly Button[] { return [...this.buttons, this.more]; }

  /** Width of each menu, shown or not, and of the button that holds those without a place. */
  widths(): number[] { return this.buttons.map(({ button }) => Math.ceil(button.get_preferred_width(-1)[1])); }
  moreWidth(): number { return Math.ceil(this.more.button.get_preferred_width(-1)[1]); }

  /** Shows the first `count` menus, all of them without a count; the others go in one button. */
  keep(count: number | null): void {
    const kept = count ?? Infinity;
    if (kept !== this.kept && this.more.menu.isOpen) this.more.menu.close();
    this.kept = kept;
    this.buttons.forEach(({ button, menu }, index) => {
      if (index >= kept && menu.isOpen) menu.close();
      button.visible = index < kept;
    });
    this.more.button.visible = this.buttons.length > kept;
  }

  /** Shows these menus. The buttons stay, and the open menu too, as long as the names are the same. */
  show(menus: readonly TopMenu[], groups: Readonly<Record<string, any>>): void {
    this.groups = groups;
    const shape = JSON.stringify(menus.map(({ key, enabled }) => [key, enabled]));
    if (shape !== this.shape) {
      const open = this.buttons.find(({ menu }) => menu.isOpen)?.key;
      this.clear();
      this.groups = groups;
      this.shape = shape;
      for (const menu of menus) this.addButton(menu);
      this.keep(Number.isFinite(this.kept) ? this.kept : null);
      this.buttons.find(({ key }) => key === open)?.menu.open();
    } else {
      menus.forEach(({ model, openAction }, index) => Object.assign(this.buttons[index]!, { model, openAction }));
      this.refreshOpen();
    }
    this.options.container.visible = this.buttons.length > 0;
    this.options.onChange?.();
  }

  /** Draws the open menu again if its rows changed. */
  refreshOpen(): void {
    for (const button of this.all) if (button.menu.isOpen) this.fill(button);
  }

  clear(): void {
    // Forgotten first: closing or destroying a popup can come back here.
    const buttons = this.buttons.splice(0);
    this.shape = '';
    this.more.menu.close({ animate: false });
    this.more.button.hide();
    for (const button of buttons) this.remove(button);
    this.options.container.hide();
  }

  destroy(): void {
    this.clear();
    this.remove(this.more);
  }

  private remove({ button, menu }: Button): void {
    menu.close({ animate: false });
    this.options.menuManager.removeMenu(menu);
    menu.destroy();
    button.destroy();
  }

  private addButton(menu: TopMenu): void {
    this.buttons.push(this.createButton(menu));
    this.options.container.set_child_above_sibling(this.more.button, null);
  }

  private createButton({ key, label, enabled, model, openAction }: TopMenu, iconName?: string, entries?: () => MenuEntry[]): Button {
    const { container, menuManager, uiGroup, stylePrefix } = this.options;
    const button = createPanelButton({
      ...(iconName ? { iconName } : { text: label }), styleClass: `${stylePrefix}-global-menu-button`, accessibleName: label, canFocus: enabled, reactive: enabled,
    }) as any;
    button.opacity = enabled ? 255 : 100;
    const metrics = this.options.getButtonMetrics();
    if (metrics) applyPanelButtonMetrics(button, metrics);
    const menu = new PopupMenu.PopupMenu(button, 0, St.Side.TOP) as any;
    uiGroup.add_child(menu.actor);
    menu.actor.hide();
    menu._boxPointer.bin.set_child(null);
    menu._boxPointer.bin.set_child(createScrollBox(menu.box, { hPolicy: 1, vPolicy: 1, overlay: true }));
    applyNativeMenuTheme(menu, `${stylePrefix}-popup`);
    menuManager.addMenu(menu);
    const entry: Button = { button, key, title: label, enabled, ...(entries && { entries }), menu, model, openAction, rows: [], signature: '', submenus: new Map() };
    this.fillOnOpen(entry);
    button.connect('clicked', () => menu.toggle());
    button.connect('popup-menu', () => menu.open());
    container.add_child(button);
    return entry;
  }

  /** The Shell does not open an empty menu: its rows have to be there before. */
  private fillOnOpen(popup: Popup): void {
    const { menu } = popup;
    const open = menu.open.bind(menu);
    menu.open = (...args: unknown[]) => {
      if (!menu.isOpen) {
        this.tellOpen(popup, true);
        popup.model.aboutToShow?.();
        this.fill(popup);
      }
      return open(...args);
    };
    menu.connect('open-state-changed', (_menu: unknown, isOpen: boolean) => {
      if (!isOpen) this.tellOpen(popup, false);
    });
  }

  /** LibreOffice fills a menu only once this action is on. */
  private tellOpen({ openAction }: Popup, open: boolean): void {
    if (!openAction) return;
    const [prefix, name] = splitAction(openAction);
    const group = this.groups[prefix];
    if (group?.has_action(name) && group.get_action_state(name)?.get_type_string() === 'b')
      group.change_action_state(name, new (group.get_action_state(name).constructor)('b', open));
  }

  private fill(popup: Popup): void {
    const { menu } = popup;
    const rows = popup.entries?.() ?? readMenuEntries(popup.model, this.groups);
    const signature = entriesSignature(rows);
    popup.rows = rows;
    if (signature === popup.signature && !menu.isEmpty()) {
      for (const [index, submenu] of popup.submenus) {
        Object.assign(submenu, { model: rows[index]!.model, openAction: rows[index]!.openAction });
        if (submenu.menu.isOpen) this.fill(submenu);
      }
      return;
    }
    popup.signature = signature;
    const open = new Set([...popup.submenus.values()].filter(({ menu: submenu }) => submenu.isOpen).map(({ menu: submenu }) => submenu.sourceActor.label.text));
    menu.removeAll();
    popup.submenus = new Map();
    // Its rows are on their way: an empty menu would close at once.
    if (!rows.length) menu.addMenuItem(new PopupMenu.PopupMenuItem('…', { reactive: false }));
    rows.forEach((row, index) => this.addRow(popup, row, index));
    alignMenuRows(menu.box, Clutter);
    for (const { menu: submenu } of popup.submenus.values()) if (open.has(submenu.sourceActor.label.text)) submenu.open(false);
  }

  private addRow(popup: Popup, row: MenuEntry, index: number): void {
    const { menu } = popup;
    if (row.kind === 'separator') {
      menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
      return;
    }
    if (row.kind === 'submenu') {
      const item = new PopupMenu.PopupSubMenuMenuItem(row.label) as any;
      applyNativeMenuTheme(item.menu, `${this.options.stylePrefix}-popup-submenu`);
      item.setSensitive(row.enabled);
      const submenu: Popup = { menu: item.menu, model: row.model, openAction: row.openAction ?? '', rows: [], signature: '', submenus: new Map() };
      this.fillOnOpen(submenu);
      popup.submenus.set(index, submenu);
      menu.addMenuItem(item);
      return;
    }
    const item = new PopupMenu.PopupMenuItem(row.label);
    item.setSensitive(row.enabled);
    if (row.mark) item.setOrnament(MARKS[row.mark]);
    if (row.accel) addMenuAccel(item, row.accel);
    item.connect('activate', () => {
      const { action = '', target } = popup.rows[index] ?? {};
      const [prefix, name] = splitAction(action);
      const group = this.groups[prefix];
      if (isActionEnabled(group, name, target)) group.activate_action(name, target ?? null);
    });
    menu.addMenuItem(item);
  }
}
