import type Clutter from 'gi://Clutter';
import type Cogl from 'gi://Cogl';
import Mtk from 'gi://Mtk';
import {logicalArea, type StageView} from '../models/backdrop-areas.js';
import type {Capture, PixelRect} from './backdrop-shaders.js';

export function eachRectangle(region: Mtk.Region, visit: (rect: Mtk.Rectangle) => void): void {
    const iterator = new Mtk.RegionIterator();
    for (iterator.init(region); !iterator.at_end(); iterator.next())
        visit(iterator.rectangle);
}

/**
 * Copies the pixels behind the actor. Damaged ones have just been painted, without the actor. The others
 * come from the previous captures or, around the actor, from what the screen shows until the next frame. `again` asks
 * for a painting of the whole. False when there is nothing to show before it.
 */
export function captureBackground(capture: Capture, inner: PixelRect, source: Cogl.Framebuffer, context: Clutter.PaintContext,
    {originX, originY, scale}: StageView, again: () => void): boolean {
    const damage = context.get_redraw_clip();
    const bounds = new Mtk.Rectangle({
        x: capture.x, y: capture.y, width: capture.usedWidth, height: capture.usedHeight,
    });
    const remaining = Mtk.Region.create_rectangle(bounds);
    const fresh = Mtk.Region.create_rectangle(bounds);
    const copy = (region: Mtk.Region) => eachRectangle(region, rect => {
        if (!source.blit(capture.framebuffer, rect.x, rect.y, rect.x - capture.x, rect.y - capture.y, rect.width, rect.height))
            throw new Error('backdrop framebuffer copy failed');
    });
    let affected = true;
    if (damage) {
        const area = new Mtk.Rectangle(logicalArea(bounds, {width: source.get_width(), height: source.get_height()}, {originX, originY, scale}));
        affected = damage.contains_rectangle(area) !== Mtk.RegionOverlap.OUT;
        // Mutter rounds the clip outwards to logical pixels: with a fractional scale, the pixels at its edge may be
        // old ones. Going from what is outside, the cuts between the rectangles of the clip are not edges.
        const outside = Mtk.Region.create_rectangle(area);
        outside.subtract(damage);
        const inset = Number.isInteger(scale) ? 0 : scale;
        eachRectangle(outside, rect => {
            const left = Math.floor((rect.x - originX) * scale - inset);
            const top = Math.floor((rect.y - originY) * scale - inset);
            fresh.subtract_rectangle(new Mtk.Rectangle({
                x: left, y: top,
                width: Math.ceil((rect.x + rect.width - originX) * scale + inset) - left,
                height: Math.ceil((rect.y + rect.height - originY) * scale + inset) - top,
            }));
        });
    }
    copy(fresh);
    remaining.subtract(fresh);
    if (remaining.is_empty()) {
        capture.valid = true;
        return true;
    }
    // The blur spreads what changed beyond the damaged pixels: redraw everything it reads, once.
    if (affected || !capture.valid)
        again();
    if (!capture.valid) {
        // Behind the actor itself the screen still shows the actor: wait for the next frame.
        const rim = Math.ceil(scale * 2);
        const behind = new Mtk.Rectangle({
            x: inner.x + rim, y: inner.y + rim,
            width: Math.max(1, inner.width - rim * 2), height: Math.max(1, inner.height - rim * 2),
        });
        if (remaining.contains_rectangle(behind) !== Mtk.RegionOverlap.OUT)
            return false;
        copy(remaining);
        capture.valid = true;
    }
    return true;
}
