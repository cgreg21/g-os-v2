import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';

/** The stage of the Cover Flow: the cards are placed in it by the layout, the window title floats over them. */
@Component({selector: 'g-os-coverflow-scene', templateUrl: './coverflow-scene.gtpl'})
export class CoverflowScene {
    scene: St.Widget | null = null;
    title: St.Label | null = null;
    readonly refs = {
        scene: (scene: St.Widget) => { this.scene = scene; },
        title: (title: St.Label) => { this.title = title; },
    };
}
