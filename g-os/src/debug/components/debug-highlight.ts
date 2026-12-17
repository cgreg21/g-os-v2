import type Clutter from 'gi://Clutter';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The red frame drawn over the actor that the debug inspector points at. */
@Component({selector: 'g-os-debug-highlight', templateUrl: './debug-highlight.gtpl'})
export class DebugHighlight {
    readonly x = input(0);
    readonly y = input(0);
    readonly width = input(1);
    readonly height = input(1);
}

/** Frames the actor on the stage; returns the function that removes the frame. */
export function highlightActor(stage: Clutter.Actor, actor: Clutter.Actor): () => void {
    if (actor === stage) throw new Error('The stage itself cannot be highlighted');
    if (actor.get_stage() !== stage || !actor.is_visible())
        throw new Error('Actor is no longer visible on the GNOME Shell stage');
    const [x, y] = actor.get_transformed_position();
    const [width, height] = actor.get_transformed_size();
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0)
        throw new Error('Actor has no visible on-screen allocation');
    const view = mountShellView(DebugHighlight, {
        x: Math.round(x), y: Math.round(y),
        width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)),
    });
    const node = view.view.node as Clutter.Actor;
    stage.add_child(node);
    stage.set_child_above_sibling(node, null);
    return () => {
        node.get_parent()?.remove_child(node);
        view.destroy();
    };
}
