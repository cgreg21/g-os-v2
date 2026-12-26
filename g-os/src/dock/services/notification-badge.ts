import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {createTaskScheduler, mountActor} from 'gnome-extension-framework/ui';
import {DockAppBadge} from '../components/dock-app-badge.ts';

/** Adds the count of unread notifications to `container`, on the top right corner of `icon`, where it stays. */
export function addNotificationBadge(container: Clutter.Actor, icon: Clutter.Actor, style: string): St.Bin {
    const badge = mountActor<St.Bin>(DockAppBadge, {});
    badge.set_style(style);
    badge.set_pivot_point(0.5, 0.5);
    container.add_child(badge);
    followIcon(badge, icon, () => placeNotificationBadge(badge, icon));
    return badge;
}

/** Runs `place` each time `indicator`, its container or `icon` moves, then again when idle: during a layout, the positions are the ones of the last frame. */
export function followIcon(indicator: Clutter.Actor, icon: Clutter.Actor, place: () => void): void {
    const tasks = createTaskScheduler();
    const move = () => {
        place();
        tasks.idleOnce('place', place);
    };
    const follow = (actor: Clutter.Actor, ...properties: string[]) => {
        for (const property of properties)
            actor.connect(`notify::${property}`, move);
    };
    follow(icon, 'allocation', 'scale-x', 'scale-y', 'translation-x', 'translation-y');
    follow(indicator.get_parent()!, 'allocation');
    follow(indicator, 'allocation');
    indicator.connect('destroy', () => tasks.destroy());
}

/** Centres a badge on the top right corner of an icon. Does nothing until both are laid out. */
export function placeNotificationBadge(badge: St.Bin, icon: Clutter.Actor): void {
    const container = badge.get_parent();
    const [iconX, iconY] = icon.get_transformed_position();
    const [iconWidth, iconHeight] = icon.get_transformed_size();
    if (!container || !(iconWidth > 0) || !(iconHeight > 0))
        return;
    const [success, x, y] = container.transform_stage_point(iconX + iconWidth, iconY);
    if (!success || !Number.isFinite(x) || !Number.isFinite(y))
        return;
    const [, width] = badge.get_preferred_width(-1);
    const [, height] = badge.get_preferred_height(width);
    const allocation = badge.get_allocation_box();
    if (![width, height, allocation.x1, allocation.y1].every(Number.isFinite))
        return;
    badge.translation_x = x - allocation.x1 - width / 2;
    badge.translation_y = y - allocation.y1 - height / 2;
}

/** Writes the count of unread notifications on a badge: "99+" above 99, hidden when there is none. */
export function setNotificationBadgeCount(badge: St.Bin, count: number): void {
    const label = badge.get_child() as St.Label;
    const text = count > 99 ? '99+' : String(count);
    if (label.text !== text)
        label.text = text;
    const visible = count > 0;
    if (badge.visible !== visible)
        badge.visible = visible;
}
