import type St from 'gi://St';
import {mountActor} from 'gnome-extension-framework/ui';
import {PanelBox} from './panel-box.ts';
import {PanelSpacer} from './panel-spacer.ts';
import {GlobalMenuBox} from './global-menu-box.ts';
import type {InputProps} from 'gnome-extension-framework/runtime';


export const createPanelBox = (inputs: InputProps<Pick<PanelBox, 'styleClass' | 'height' | 'reactive' | 'visible'>>) =>
    mountActor<St.BoxLayout>(PanelBox, inputs);
export const createPanelSpacer = () => mountActor<St.Widget>(PanelSpacer, {});
export const createGlobalMenuBox = () => mountActor<St.BoxLayout>(GlobalMenuBox, {});
