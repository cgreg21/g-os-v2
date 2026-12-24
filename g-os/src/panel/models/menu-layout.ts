/**
 * Shared building blocks of the topbar menus.
 *
 * Every menu starts with what it is about: an icon on a disc, a title, what is going on, then its switch and a round
 * button to its settings. Under it, tiles for what is done or chosen at a click, wide sliders, and rows on cards. The
 * blocks sit in native popup-menu items; their colours come from the theme and from the accent colour of GNOME.
 */

import {fillMenuControlRow} from '../components/menu-control-row.ts';
import {createMenuActionButton} from '../components/menu-action.ts';
import {createMenuHero} from '../components/menu-hero.ts';
import {createMenuTiles, type MenuTile} from '../components/menu-tiles.ts';
import {fillMenuRow} from '../components/menu-row.ts';
import type {ReadonlySignal} from 'gnome-extension-framework/runtime';
import {createMenuIcon} from 'gnome-extension-framework/ui';

const SETTINGS_ICON = 'emblem-system-symbolic';

export interface MenuToolkit {
    St: any;
    Clutter: any;
    PopupMenu: any;
}

export interface MenuHeaderOptions {
    iconName?: string;
    /** Ready-made actor shown in place of the icon: the user's avatar, a gauge. */
    picture?: any;
    title: string;
    /** What is going on, under the title. */
    detail?: string;
    /** Adds the main switch of the menu, initially in this state. */
    checked?: boolean;
    /** A round button at the end, to the matching settings unless it has an icon of its own. It closes the menu. */
    action?: {label: string; activate: () => void; iconName?: string};
}

export interface MenuRowOptions {
    iconName?: string;
    label: string;
    /** Second line under the label. */
    detail?: string;
    /** Short state or value shown at the end of the row. */
    trailing?: string;
    /** Marks the row as one choice of a list; true shows the check mark. */
    checked?: boolean;
    accessibleName?: string;
    /** Makes the row interactive. It acts in place and leaves the menu open. */
    onActivate?: () => void;
}

/** Items that are not to be chosen are dimmed by the themes; what they say stays readable. */
function keepReadable(item: any): void {
    item.remove_style_class_name('popup-inactive-menu-item');
    item.remove_style_pseudo_class('insensitive');
}

function hideOrnament(item: any, {PopupMenu}: MenuToolkit): void {
    item.setOrnament?.(PopupMenu.Ornament?.HIDDEN);
}

/**
 * Row made of an icon, a label and the native switch. Activating it flips the
 * switch in place: the native item would also close the menu, hiding the result.
 */
export function createMenuSwitchRow(toolkit: MenuToolkit,
    {iconName, label, checked}: {iconName: string; label: string; checked: boolean}) {
    const {PopupMenu} = toolkit;
    const icon = createMenuIcon(iconName);
    const item = new PopupMenu.PopupSwitchMenuItem(label, checked);
    item.insert_child_below?.(icon, item.label);
    hideOrnament(item, toolkit);
    item.activate = () => item.toggle();
    return {item, icon};
}

/** The top of a menu. `detail` and `value` are texts to update in place; `item` holds the switch, if there is one. */
export function createMenuHeader(toolkit: MenuToolkit, {iconName = '', picture = null, title, detail = '', checked, action}: MenuHeaderOptions) {
    const {PopupMenu} = toolkit;
    const hero = createMenuHero({iconName, picture, title, detail, value: ''});
    const item = checked === undefined ? createMenuItem(toolkit) : new PopupMenu.PopupSwitchMenuItem(title, checked);
    item.add_style_class_name('g-os-menu-header');
    if (checked === undefined) {
        item.add_child(hero.node);
    } else {
        item.insert_child_below(hero.node, item.label);
        item.label.hide();
        hideOrnament(item, toolkit);
        item.activate = () => item.toggle();
        // The rest of the row is for the title: the switch only takes its own width.
        item.get_last_child().x_expand = false;
        const sync = () => hero.badge?.[item.state ? 'remove_style_class_name' : 'add_style_class_name']('g-os-menu-badge-off');
        item.connect('notify::state', sync);
        sync();
    }
    if (action)
        item.add_child(createMenuActionButton({iconName: action.iconName ?? SETTINGS_ICON, label: action.label, activate: () => {
            item._getTopMenu().close();
            action.activate();
        }}));
    return {item, icon: hero.icon as any, title: hero.title as any, detail: hero.detail as any, value: hero.value as any};
}

/** Tiles side by side: what is done at a click, what is turned on, or the choices of one setting. */
export function createMenuTilesItem(toolkit: MenuToolkit, tiles: ReadonlySignal<readonly MenuTile[]>, columns = 3) {
    const item = createMenuItem(toolkit);
    item.add_style_class_name('g-os-menu-tiles-item');
    item.add_child(createMenuTiles(tiles, columns));
    return item;
}

/** A group of rows on a card. */
export function createMenuCard({PopupMenu}: MenuToolkit) {
    const section = new PopupMenu.PopupMenuSection();
    section.box.add_style_class_name('g-os-menu-card');
    return section;
}

/** Title of a group of rows: the native separator, without its line. */
export function createMenuSection(toolkit: MenuToolkit, title: string) {
    const item = new toolkit.PopupMenu.PopupSeparatorMenuItem(title);
    item.add_style_class_name('g-os-menu-section');
    return item;
}

/**
 * The single row type of every menu: icon, label with an optional detail line,
 * then a state at the end. The parts stay reachable as `rowIcon`, `rowLabel`,
 * `rowDetail` and `rowTrailing` so a menu can update them in place.
 */
export function createMenuRow(toolkit: MenuToolkit, options: MenuRowOptions) {
    const {PopupMenu} = toolkit;
    const {iconName, label, detail, trailing, checked, accessibleName, onActivate} = options;
    const item = new PopupMenu.PopupBaseMenuItem(onActivate ? {} : {reactive: false, can_focus: false});
    if (!onActivate)
        keepReadable(item);
    if (checked === undefined)
        hideOrnament(item, toolkit);
    else
        item.setOrnament?.(checked ? PopupMenu.Ornament?.CHECK : PopupMenu.Ornament?.NONE);

    const parts = fillMenuRow(item, {iconName: iconName ?? '', label, detail: detail ?? null, trailing: trailing ?? null});
    item.rowIcon = parts.icon;
    item.rowLabel = parts.label;
    item.rowDetail = parts.detail;
    item.rowTrailing = parts.trailing;
    if (accessibleName)
        item.accessible_name = accessibleName;
    if (onActivate)
        item.activate = () => onActivate();
    return item;
}

/** Bare row, for a component that draws its content. */
export function createMenuItem(toolkit: MenuToolkit) {
    const item = new toolkit.PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
    keepReadable(item);
    hideOrnament(item, toolkit);
    return item;
}

/** Row holding a control such as a slider between its icon and its value; `item.controlIcon`, `item.controlValue`. */
export function createMenuControlRow(toolkit: MenuToolkit, {iconName, control, value = ''}: {iconName: string; control: any; value?: string}) {
    const item = createMenuItem(toolkit);
    const parts = fillMenuControlRow(item, {iconName, control, value});
    item.controlIcon = parts.icon;
    item.controlValue = parts.value;
    return item;
}
