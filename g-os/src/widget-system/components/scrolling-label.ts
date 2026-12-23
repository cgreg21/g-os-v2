import type St from 'gi://St';
import {GefScrollingLabel, mountShellComponent, renderScrollingLabel} from 'gnome-extension-framework/ui';

const definition = {inputs: [], create: () => new GefScrollingLabel(), render: renderScrollingLabel};

/** A line of text that scrolls slowly when it lacks room. */
export function createScrollingLabel() {
    const {instance, view} = mountShellComponent(definition);
    const actor = view.node as St.ScrollView;
    return {actor, setText: (text: string) => { instance.text = text; }};
}
