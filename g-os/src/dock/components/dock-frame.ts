import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {mountActor, mountShellView} from 'gnome-extension-framework/ui';
import {DockBox} from './dock-box.ts';
import {DockViewport} from './dock-viewport.ts';
import {DockContainer} from './dock-container.ts';
import {DockStrip} from './dock-strip.ts';
import {DockBackground} from './dock-background.ts';


export const createDockBox = (inputs: {vertical: boolean; style: string}) =>
    mountActor<St.BoxLayout>(DockBox, inputs);

/** The magnification viewport around `dock`. */
export function createDockViewport(dock: Clutter.Actor): St.Viewport {
    const viewport = mountActor<St.Viewport>(DockViewport, {});
    viewport.add_child(dock);
    return viewport;
}

export const createDockContainer = (vertical: boolean) =>
    mountActor<St.ScrollView>(DockContainer, {vertical});

export const createDockStrip = (inputs: {reactive: boolean; size?: number}) =>
    mountActor<St.Widget>(DockStrip, inputs);

export function createDockBackground(visible: boolean) {
    const view = mountShellView(DockBackground, {visible});
    const root = view.view.node as St.Widget;
    return {root, theme: view.instance.parts.theme!, surface: view.instance.parts.surface!};
}
