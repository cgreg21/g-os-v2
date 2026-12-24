import type St from 'gi://St';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** A piece of a menu: its actor, and the way to give new values to its inputs. The template does the rest. */
export interface MenuPart<Part> {
    readonly node: St.Widget;
    update(values: InputProps<Part>): void;
}

export function mountMenuPart<Part>(type: new () => Part, inputs: InputProps<Part>): MenuPart<Part> {
    const view = mountShellView(type, inputs as Record<string, unknown>);
    return {
        node: view.view.node,
        update: values => {
            for (const [name, value] of Object.entries(values))
                view.setInput(name, value);
        },
    };
}
