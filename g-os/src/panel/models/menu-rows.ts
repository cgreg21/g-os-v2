export function expandHorizontally(actor) {
    actor.set_x_expand?.(true);
    return actor;
}

export function alignMenuRows(actor, Clutter) {
    if (!actor)
        return;
    if (actor.has_style_class_name?.('popup-menu-item'))
        actor.add_style_class_name?.('g-os-status-menu-row');
    if (['popup-menu-item', 'bt-device-item', 'nm-network-item'].some(name => actor.has_style_class_name?.(name))) {
        for (const child of actor.get_children())
            child.y_align = Clutter.ActorAlign.CENTER;
    }
    for (const child of actor.get_children?.() ?? [])
        alignMenuRows(child, Clutter);
}
