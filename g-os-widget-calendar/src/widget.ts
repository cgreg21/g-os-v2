// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
// Le contexte et les acteurs St sont manipulés dynamiquement : ils sont typés any.
export function create(context: any) {
    const { api, config } = context;
    if (context.target === 'dock')
        return api.createDockBuiltin('calendar', context);
    const actor = api.box({ style_class: 'g-os-desktop-widget g-os-desktop-widget-calendar', vertical: true });
    if (config.view === 'Mois') {
        const handle = api.label('Calendrier', { style_class: 'g-os-calendar-drag-handle' });
        const calendar = api.createMonthCalendar();
        actor.add_child(handle);
        actor.add_child(calendar.actor);
        const update = () => calendar.setDate(calendar.selectedDate);
        api.watchClock(update);
        return { actor, update, dragHandle: handle };
    }
    actor.monthLabel = api.label('', { style_class: 'g-os-desktop-widget-month' });
    actor.dayLabel = api.label('', { style_class: 'g-os-desktop-widget-day' });
    actor.weekdayLabel = api.label('', { style_class: 'g-os-desktop-widget-weekday', visible: config['show-weekday'] });
    for (const label of [actor.monthLabel, actor.dayLabel, actor.weekdayLabel])
        actor.add_child(label);
    const update = () => {
        const date = api.now();
        actor.monthLabel.text = date.format('%B %Y');
        actor.dayLabel.text = date.format('%d');
        actor.weekdayLabel.text = date.format('%A');
    };
    api.watchClock(update);
    update();
    return { actor, update, dragHandle: actor };
}
