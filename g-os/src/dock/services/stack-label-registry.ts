import type Clutter from 'gi://Clutter';
import type St from 'gi://St';

export type StackLabel = {root: Clutter.Actor; label: St.Label; item: St.Button};
const labels = new Set<StackLabel>();
const listeners = new Set<(entry: StackLabel, added: boolean) => void>();

export function registerStackLabel(root: Clutter.Actor, label: St.Label, item: St.Button) {
    const entry = {root, label, item};
    labels.add(entry);
    const destroyed = label.connect('destroy', () => {
        label.disconnect(destroyed);
        labels.delete(entry);
        for (const listener of listeners)
            listener(entry, false);
    });
    for (const listener of listeners)
        listener(entry, true);
}

export function watchStackLabels(listener: (entry: StackLabel, added: boolean) => void) {
    listeners.add(listener);
    for (const entry of labels)
        listener(entry, true);
    return () => { listeners.delete(listener); };
}
