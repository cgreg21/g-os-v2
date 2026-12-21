import type St from 'gi://St';

/** Writes the count of unread notifications on a badge: "99+" above 99, hidden when there is none. */
export function setNotificationBadgeCount(badge: St.Label, count: number): void {
    const text = count > 99 ? '99+' : String(count);
    if (badge.text !== text)
        badge.text = text;
    const visible = count > 0;
    if (badge.visible !== visible)
        badge.visible = visible;
}
