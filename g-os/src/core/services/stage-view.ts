import type Clutter from 'gi://Clutter';
import type Cogl from 'gi://Cogl';
import Mtk from 'gi://Mtk';
import type {StageView} from '../models/backdrop-areas.js';

/**
 * The part of the stage that a framebuffer shows while an actor is painted: a screen, or a screenshot of all of
 * them. Null for any other picture, such as the recording of a single window.
 */
export function stageViewOf(actor: Clutter.Actor, framebuffer: Cogl.Framebuffer): StageView | null {
    const views = actor.peek_stage_views();
    const [stageWidth, stageHeight] = global.stage.get_size();
    const screenshotScale = framebuffer.get_width() / stageWidth;
    const scaledFullStage = views.length > 0 &&
        !views.some(candidate => candidate.get_framebuffer() === framebuffer) &&
        [1, 1.25].includes(screenshotScale) &&
        Math.round(stageHeight * screenshotScale) === framebuffer.get_height();
    const fullStage = scaledFullStage || views.length > 0 && views.every(candidate =>
        Math.round(stageWidth * candidate.get_scale()) === framebuffer.get_width() &&
        Math.round(stageHeight * candidate.get_scale()) === framebuffer.get_height());
    const compatible = views.filter(candidate =>
        candidate.get_framebuffer().get_width() === framebuffer.get_width() &&
        candidate.get_framebuffer().get_height() === framebuffer.get_height());
    const view = views.find(candidate => candidate.get_framebuffer() === framebuffer) ??
        (compatible.length === 1 ? compatible[0] : fullStage ? views[0] : undefined);
    if (!view)
        return null;
    const layout = Mtk.Rectangle.new_empty();
    view.get_layout(layout);
    return {
        scale: scaledFullStage ? screenshotScale : view.get_scale(),
        originX: fullStage ? 0 : layout.x,
        originY: fullStage ? 0 : layout.y,
    };
}
