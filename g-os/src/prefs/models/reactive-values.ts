import {signal} from 'gnome-extension-framework/runtime';

/** A copy of `values` whose keys can be read and written as usual, and which updates the templates that read them. */
export function reactiveValues(values: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const copy: Record<string, unknown> = {};
    for (const [key, initial] of Object.entries(values)) {
        const value = signal(initial);
        Object.defineProperty(copy, key, {enumerable: true, get: () => value.get(), set: next => value.set(next)});
    }
    return copy;
}
