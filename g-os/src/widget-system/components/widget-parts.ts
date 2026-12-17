import type St from 'gi://St';
import {mountShellView} from 'gnome-extension-framework/ui';
import {WidgetCard} from './widget-card.ts';
import {WidgetButton} from './widget-button.ts';
import type {InputValues} from 'gnome-extension-framework/runtime';

export function createWidgetCard(inputs: InputValues<Pick<WidgetCard, 'widget' | 'target' | 'title' | 'iconName'>>) {
    const view = mountShellView(WidgetCard, inputs);
    const {actor, header, body} = view.instance.parts as {actor: St.BoxLayout; header: St.BoxLayout; body: St.BoxLayout};
    return {actor, body, dragHandle: header};
}

export function createWidgetButton(inputs: InputValues<Pick<WidgetButton, 'iconName' | 'name' | 'onClick'>>): St.Button {
    const view = mountShellView(WidgetButton, inputs);
    return view.view.node as St.Button;
}
