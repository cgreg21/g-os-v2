// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
// Le contexte et les acteurs St sont manipulés dynamiquement : ils sont typés any.
export function create(context: any) {
    const { api, config } = context;
    const dock = context.target === 'dock';
    const view = api.card('Minuteur', 'preferences-system-time');
    const value = context.square && dock ? api.icon('preferences-system-time', context.iconSize)
        : api.label('', { style_class: 'g-os-utility-value' });
    view.body.add_child(value);
    const ring = !dock ? api.progressRing(96) : null;
    if (ring)
        view.body.add_child(ring.actor);
    const duration = config.minutes * 60000;
    const shared = config.source !== 'independent' ? api.sharedTimer : null;
    if (config.source !== 'independent' && !shared)
        throw new Error('Le minuteur partage est indisponible');
    const remaining = (state: any) => state.running ? Math.max(0, state.deadline - api.wallTime()) : state.remaining ?? duration;
    const toggle = () => {
        if (shared) {
            const state = shared.getState();
            if (state.running)
                shared.pause();
            else if (state.paused)
                shared.resume();
            else
                shared.start(config.minutes);
            return;
        }
        const state = api.getState();
        const rest = remaining(state);
        if (state.running)
            api.saveState({ running: false, remaining: rest });
        else {
            const time = rest > 0 ? rest : duration;
            api.saveState({ running: true, remaining: time, deadline: api.wallTime() + time, finished: false });
        }
    };
    let play: any;
    if (!dock) {
        const controls = api.box({});
        play = api.button('media-playback-start', 'Demarrer ou mettre en pause', toggle);
        controls.add_child(play);
        controls.add_child(api.button('view-refresh', 'Reinitialiser le minuteur', () => {
            if (shared)
                shared.reset();
            else
                api.saveState({ running: false, remaining: duration, finished: false });
        }));
        view.body.add_child(controls);
    }
    const update = () => {
        if (shared) {
            const state = shared.getState();
            const left = state.running || state.paused || state.finished ? state.seconds * 1000 : duration;
            const total = state.durationSeconds > 0 ? state.durationSeconds * 1000 : duration;
            if (!(context.square && dock))
                value.text = state.finished ? 'Termine' : api.formatDuration(left);
            if (ring) {
                ring.setValue(total > 0 ? left / total * 100 : 0);
                ring.label.text = state.finished ? 'Fin' : api.formatDuration(left);
            }
            if (play)
                play.get_child().icon_name = state.running ? 'media-playback-pause' : 'media-playback-start';
            return;
        }
        let state = api.getState();
        if (state.running && remaining(state) === 0) {
            api.saveState({ running: false, remaining: 0, finished: true });
            if (config.notify)
                api.notify('Minuteur termine');
            state = api.getState();
        }
        if (!(context.square && dock))
            value.text = state.finished ? 'Termine' : api.formatDuration(remaining(state));
        if (ring) {
            const left = remaining(state);
            ring.setValue(duration > 0 ? left / duration * 100 : 0);
            ring.label.text = state.finished ? 'Fin' : api.formatDuration(left);
        }
        if (play)
            play.get_child().icon_name = state.running ? 'media-playback-pause' : 'media-playback-start';
    };
    if (shared) {
        let active = true;
        const unsubscribe = shared.subscribe(() => {
            if (active)
                update();
        });
        api.onCleanup(() => {
            active = false;
            unsubscribe();
        });
    }
    else {
        api.watchState(update);
        api.every(1000, update);
    }
    update();
    return { ...view, value, toggle, update };
}
