import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountActor} from 'gnome-extension-framework/ui';
import {ThemeProbe} from './theme-probe.ts';

/** The actor that carries a blur effect behind a menu, a window or a label; the blur code places it. */
@Component({selector: 'g-os-backdrop', templateUrl: './backdrop.gtpl'})
export class Backdrop {
    readonly name = input('');
    readonly visible = input(true);
}


export const createBackdrop = (inputs: {name?: string; visible?: boolean} = {}) =>
    mountActor<St.Widget>(Backdrop, inputs);
export const createThemeProbe = () => mountActor<St.Button>(ThemeProbe, {});
