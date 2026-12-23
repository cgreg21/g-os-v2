/**
 * Shared building blocks of the topbar menus.
 *
 * Every menu follows the same skeleton: a header, titled sections of rows and a
 * settings footer. The blocks are native popup-menu items and carry only style
 * classes that GNOME Shell itself defines, so any Shell theme styles them without
 * knowing G-Os. The content of the rows is the `menu-row.gtpl` component.
 */

import {fillMenuControlRow} from '../components/menu-control-row.ts';
import {fillMenuRow} from '../components/menu-row.ts';
import {createMenuIcon} from 'gnome-extension-framework/ui';

export interface MenuToolkit {
    St: any;
    Clutter: any;
    PopupMenu: any;
}

export interface MenuHeaderOptions {
    iconName?: string;
    /** Ready-made actor shown in place of the icon, such as the user's avatar. */
    icon?: any;
    title: string;
    /** Adds the main switch of the menu, initially in this state. */
    checked?: boolean;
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

/** Non-interactive items are dimmed by themes; information that matters stays readable. */
function keepReadable(item: any): void {
    item.remove_style_class_name?.('popup-inactive-menu-item');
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

/** First row of a menu: icon, title, then either the main switch or a state text. */
export function createMenuHeader(toolkit: MenuToolkit, {iconName, icon, title, checked}: MenuHeaderOptions) {
    const {Clutter, PopupMenu} = toolkit;
    if (checked !== undefined)
        return {...createMenuSwitchRow(toolkit, {iconName: iconName ?? '', label: title, checked}), title: null, detail: null};
    const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
    keepReadable(item);
    hideOrnament(item, toolkit);
    const parts = fillMenuRow(item, {iconName: icon ? '' : iconName ?? '', label: title, trailing: '', trailingClass: ''});
    if (icon) {
        icon.y_align = Clutter.ActorAlign.CENTER;
        item.insert_child_below(icon, parts.node);
    }
    const headerIcon: any = icon ?? parts.icon;
    const titleLabel: any = parts.label;
    const detail: any = parts.trailing;
    return {item, icon: headerIcon, title: titleLabel, detail};
}

/** Title of a group of rows: the native separator, which draws its label before the line. */
export function createMenuSection(toolkit: MenuToolkit, title: string) {
    return new toolkit.PopupMenu.PopupSeparatorMenuItem(title);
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

/** Last entry of a menu: a separator, then the link to the matching system settings. */
export function addMenuFooter(menu: any, toolkit: MenuToolkit, label: string, callback: () => void) {
    menu.addMenuItem(new toolkit.PopupMenu.PopupSeparatorMenuItem());
    return menu.addAction(label, callback);
}
