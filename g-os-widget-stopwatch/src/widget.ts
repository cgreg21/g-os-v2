// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
// Le contexte et les acteurs St sont manipulés dynamiquement : ils sont typés any.
export function create(context: any) {
    const { api } = context;
    const dock = context.target === 'dock';
    const view = api.card('Chronometre', 'appointment-soon');
    const value = context.square && dock ? api.icon('appointment-soon', context.iconSize)
        : api.label('', { style_class: 'g-os-utility-value' });
    view.body.add_child(value);
    const ring = !dock ? api.progressRing(96) : null;
    if (ring)
        view.body.add_child(ring.actor);
    const elapsed = (state: any) => (state.elapsed || 0) + (state.running ? api.wallTime() - state.startedAt : 0);
    const toggle = () => {
        const state = api.getState();
        api.saveState({ elapsed: elapsed(state), running: !state.running, startedAt: api.wallTime() });
    };
    const lap = () => {
        const state = api.getState();
        api.saveState({ laps: [...(state.laps || []), elapsed(state)].slice(-5),
            lapCount: (state.lapCount ?? state.laps?.length ?? 0) + 1 });
    };
    let play: any;
    let laps: any;
    if (!dock) {
        const controls = api.box({});
        play = api.button('media-playback-start', 'Demarrer ou mettre en pause', toggle);
        controls.add_child(play);
        controls.add_child(api.button('list-add', 'Enregistrer un tour', lap));
        controls.add_child(api.button('view-refresh', 'Reinitialiser le chronometre', () => api.saveState({ elapsed: 0, running: false, laps: [], lapCount: 0 })));
        view.body.add_child(controls);
        laps = api.box({ vertical: true });
        view.body.add_child(laps);
    }
    const update = () => {
        const state = api.getState();
        const time = elapsed(state);
        if (!(context.square && dock))
            value.text = api.formatDuration(time);
        if (ring) {
            ring.setValue((time % 60000) / 600);
            ring.label.text = api.formatDuration(time);
        }
        if (play)
            play.get_child().icon_name = state.running ? 'media-playback-pause' : 'media-playback-start';
        if (laps) {
            laps.destroy_all_children();
            const visible = (state.laps || []).slice(-3);
            const first = (state.lapCount ?? state.laps?.length ?? 0) - visible.length + 1;
            visible.forEach((time: any, index: any) => laps.add_child(api.label(`Tour ${first + index} : ${api.formatDuration(time)}`)));
        }
    };
    api.watchState(update);
    api.every(1000, update);
    update();
    return { ...view, value, toggle, lap, update };
}
