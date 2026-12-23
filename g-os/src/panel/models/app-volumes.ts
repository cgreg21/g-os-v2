/** What is read from a sound stream; an application often has several, one for each tab of a browser. */
export interface SoundStream {
    readonly volume: number;
    readonly is_muted: boolean;
}

/** The part of a stream that tells which application plays it. */
export interface StreamOrigin {
    readonly is_event_stream: boolean;
    get_name(): string | null;
}

/** Sounds that no application plays for the user: the alerts of the system, and the silent streams of the screen reader. */
export function isAppStream(stream: StreamOrigin): boolean {
    return !stream.is_event_stream && !/^speech-dispatcher/i.test(stream.get_name() ?? '');
}

/** The desktop files that may belong to a stream, from the surest to the least sure. */
export function desktopIds(...names: readonly (string | null | undefined)[]): string[] {
    const ids = names.filter((name): name is string => Boolean(name))
        .flatMap(name => [name, name.toLowerCase(), name.toLowerCase().replaceAll(' ', '-')]);
    return [...new Set(ids)].map(id => id.endsWith('.desktop') ? id : `${id}.desktop`);
}

/** The volume of an application: the one of its loudest stream. It is muted when none can be heard. */
export function appVolume(streams: readonly SoundStream[]): {volume: number; muted: boolean} {
    const heard = streams.filter(stream => !stream.is_muted && stream.volume > 0);
    const volume = Math.max(0, ...(heard.length ? heard : streams).map(stream => stream.volume));
    return {volume, muted: heard.length === 0};
}
