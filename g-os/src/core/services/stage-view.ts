import type Clutter from 'gi://Clutter';
import type Cogl from 'gi://Cogl';
import Mtk from 'gi://Mtk';
import {overlap, type Area, type StageView} from '../models/backdrop-areas.js';

/**
 * The part of the stage that a framebuffer shows while an actor is painted: a screen, or a screenshot of all of
 * them. Null for any other picture, such as the recording of a single window.
 */
export function stageViewOf(actor: Clutter.Actor, framebuffer: Cogl.Framebuffer): StageView | null {
    const [width, height] = [framebuffer.get_width(), framebuffer.get_height()];
    // Not the views of the actor: a window that has just been placed may still be given those of another screen.
    const views = global.stage.peek_stage_views();
    const shown = views.find(view => view.get_framebuffer() === framebuffer);
    if (shown)
        return placeOf(shown);
    const [stageWidth, stageHeight] = global.stage.get_size();
    // A screenshot has the scale of one of the screens, or none.
    const scale = [1, ...views.map(view => view.get_scale())]
        .find(candidate => Math.round(stageWidth * candidate) === width && Math.round(stageHeight * candidate) === height);
    if (scale !== undefined)
        return {scale, originX: 0, originY: 0};
    // A recording of one screen has its size.
    const alike = actor.peek_stage_views().filter(view =>
        view.get_framebuffer().get_width() === width && view.get_framebuffer().get_height() === height);
    return alike.length === 1 ? placeOf(alike[0]!) : null;
}

/** The screen that shows most of an area of the stage. */
export function mainScreen(area: Area): Cogl.Framebuffer {
    const shown = (view: Clutter.StageView) => {
        const layout = Mtk.Rectangle.new_empty();
        view.get_layout(layout);
        return overlap(layout, area);
    };
    return global.stage.peek_stage_views().reduce((best, view) => shown(view) > shown(best) ? view : best).get_framebuffer();
}

function placeOf(view: Clutter.StageView): StageView {
    const layout = Mtk.Rectangle.new_empty();
    view.get_layout(layout);
    return {scale: view.get_scale(), originX: layout.x, originY: layout.y};
}
