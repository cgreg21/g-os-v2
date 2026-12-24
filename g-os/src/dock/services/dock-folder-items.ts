import St from 'gi://St';
import Clutter from 'gi://Clutter';
import {mountActor} from 'gnome-extension-framework/ui';
import {DockAppBadge} from '../components/dock-app-badge.ts';
import {conceal, reveal} from '../../common/services/motion.ts';
import {setNotificationBadgeCount} from './notification-badge.ts';

/** Scale of a folder item's icon under the pointer: a small growth, as the Dock's own hover. */
const HOVER_SCALE = 1.08;

/** The count badge of an application in a folder: a corner of `stack`, as the Dock's application icons have. */
export function addNotificationBadge(item: St.Button, stack: St.Widget, appId: string, counts: Map<string, number>, style: string): void {
    const badge = mountActor<St.Label>(DockAppBadge, {});
    badge.set_style(style);
    badge.x_align = Clutter.ActorAlign.END;
    badge.y_align = Clutter.ActorAlign.START;
    stack.add_child(badge);
    Object.assign(item, {notificationBadge: badge, notificationAppId: appId});
    setNotificationBadgeCount(badge, counts.get(appId) ?? 0);
}

export function syncFolderItemBadges(actor: Clutter.Actor & {notificationAppId?: string; notificationBadge?: St.Label},
    counts: Map<string, number>): void {
    if (actor.notificationAppId !== undefined && actor.notificationBadge)
        setNotificationBadgeCount(actor.notificationBadge, counts.get(actor.notificationAppId) ?? 0);
    for (const child of actor.get_children?.() ?? [])
        syncFolderItemBadges(child as Clutter.Actor, counts);
}

/** A folder item grows a little under the pointer, as a Dock icon does. Only its icon scales: the label stays put. */
export function attachFolderItemHover(item: St.Button, icon: St.Icon | null): void {
    if (!icon)
        return;
    icon.set_pivot_point(0.5, 0.5);
    const update = () => {
        const scale = item.hover || item.has_key_focus() ? HOVER_SCALE : 1;
        icon.ease({scaleX: scale, scaleY: scale, duration: 120, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    };
    item.connect('notify::hover', update);
    item.connect('key-focus-in', update);
    item.connect('key-focus-out', update);
}

/**
 * In a grid the names are truncated: the full name of the file or application appears in the Dock tooltip above
 * the item, as the Dock's own icons show theirs.
 */
export function attachGridTooltip(item: St.Button, screen: any, name: string): void {
    item.connect('notify::hover', () => {
        const tooltip = screen?.tooltip;
        if (!tooltip)
            return;
        if (!item.hover) {
            conceal(tooltip);
            return;
        }
        tooltip.text = name;
        screen.tooltipMeasureText = null;
        // The folder's menu is added after the tooltip: raise the tooltip above it, in the same layer.
        tooltip.get_parent()?.set_child_above_sibling(tooltip, null);
        reveal(tooltip);
        const [itemX, itemY] = item.get_transformed_position();
        const [itemWidth] = item.get_transformed_size();
        const [, width] = tooltip.get_preferred_width(-1);
        const [, height] = tooltip.get_preferred_height(width);
        const monitor = screen.monitor;
        const x = Math.max(monitor.x, Math.min(itemX + (itemWidth - width) / 2, monitor.x + monitor.width - width));
        const y = Math.max(monitor.y, itemY - height - 8);
        tooltip.set_position(Math.round(x), Math.round(y));
    });
    item.connect('destroy', () => {
        if (item.hover && screen?.tooltip)
            conceal(screen.tooltip);
    });
}
