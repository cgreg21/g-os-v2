import { registerUniqueClass } from 'gnome-extension-framework/runtime';
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import {eachRectangle} from './backdrop-capture.js';
import {countTextures} from './backdrop-registry.js';
import type {PixelRect, Sheet} from './backdrop-shaders.js';
import type {RoundedBackdrop} from './rounded-backdrop.js';
import {stageViewOf} from './stage-view.js';

/** A copy of the pixels of one window, only used while this window is painted: they all share it. */
interface Board {
    readonly framebuffer: Cogl.Offscreen;
    readonly width: number;
    readonly height: number;
    /** What was last painted with it. */
    painted: Cogl.Framebuffer;
}
let board: Board | null = null;
let users = 0;

/** A board of at least this size. What was painted with the last copy has to be done before the next one. */
function boardFor(width: number, height: number, target: Cogl.Framebuffer): Board {
    if (board && board.painted !== target)
        board.painted.flush();
    if (!board || board.width < width || board.height < height) {
        const [wide, high] = [Math.max(Math.ceil(width / 64) * 64, board?.width ?? 0), Math.max(Math.ceil(height / 64) * 64, board?.height ?? 0)];
        const texture = Cogl.Texture2D.new_with_size(global.stage.get_context().get_backend().get_cogl_context(), wide, high);
        texture.set_auto_mipmap(false);
        const framebuffer = Cogl.Offscreen.new_with_texture(texture);
        if (!framebuffer.allocate())
            throw new Error('window glass framebuffer allocation failed');
        countTextures(wide, high, 1);
        board = {framebuffer, width: wide, height: high, painted: target};
    }
    board.painted = target;
    return board;
}

/** The part of `inner`, in pixels, that this frame paints: the copy needs no other. */
function paintedPart(inner: PixelRect, {view}: Sheet, target: Cogl.Framebuffer, context: Clutter.PaintContext): PixelRect {
    const damage = context.get_redraw_clip();
    if (!damage)
        return inner;
    const {scale, originX, originY} = view;
    // Not `get_extents()`: it returns a structure that is not a pointer, and GJS crashes the Shell on it.
    let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
    eachRectangle(damage, rect => {
        x1 = Math.min(x1, rect.x);
        y1 = Math.min(y1, rect.y);
        x2 = Math.max(x2, rect.x + rect.width);
        y2 = Math.max(y2, rect.y + rect.height);
    });
    const left = Math.max(inner.x, Math.floor((x1 - originX) * scale) - 1);
    const top = Math.max(inner.y, Math.floor((y1 - originY) * scale) - 1);
    const right = Math.min(inner.x + inner.width, Math.ceil((x2 - originX) * scale) + 1);
    const bottom = Math.min(inner.y + inner.height, Math.ceil((y2 - originY) * scale) + 1);
    return {x: left, y: top, width: right - left, height: bottom - top};
}

/**
 * Lays the glass of a held `RoundedBackdrop` over the content of a window, painted just before: it takes the place of the plain
 * surfaces of the application, and leaves its texts and its pictures as sharp and opaque as they are.
 */
export const WindowGlass = registerUniqueClass(GObject, 'WindowGlass',
class WindowGlass extends Clutter.Effect {
    source: RoundedBackdrop | null = null;
    /** The part of the surfaces of the application that stays, from 0 to 1. */
    opacity = 1;
    /** Whether these surfaces are light, and the texts dark. */
    light = false;
    private failed = false;

    vfunc_set_actor(actor: Clutter.Actor | null): void {
        const had = this.get_actor() !== null;
        super.vfunc_set_actor(actor);
        users += Number(actor !== null) - Number(had);
        if (users === 0)
            board = null;
    }

    vfunc_paint_node(root: Clutter.PaintNode, context: Clutter.PaintContext): void {
        const sheet = this.source?.sheet;
        if (!sheet || this.failed)
            return;
        try {
            this.lay(sheet, root, context);
        } catch (error) {
            this.failed = true;
            console.warn(`G-OS blur: window glass failed; the window stays opaque (${String(error)})`);
        }
    }

    private lay(sheet: Sheet, root: Clutter.PaintNode, context: Clutter.PaintContext): void {
        const {inner, pipeline, set} = sheet;
        const target = context.get_framebuffer();
        // Another extension may paint the whole window into a picture of its own, to animate it: the place of its pixels is
        // then not the one on the screen, and all of them are copied.
        const picture = stageViewOf(this.get_actor(), target) === null;
        const [width, height] = picture ? [target.get_width(), target.get_height()] : [inner.width, inner.height];
        const part = picture ? {x: 0, y: 0, width, height} : paintedPart(inner, sheet, target, context);
        if (part.width <= 0 || part.height <= 0)
            return;
        const copy = boardFor(width, height, target);
        const [originX, originY] = picture ? [0, 0] : [inner.x, inner.y];
        if (!target.blit(copy.framebuffer, part.x, part.y, part.x - originX, part.y - originY, part.width, part.height))
            throw new Error('window copy failed');
        pipeline.set_layer_texture(2, copy.framebuffer.get_texture());
        set('content_picture', Number(picture));
        set('content_width', (picture ? 1 : width) / copy.width);
        set('content_height', (picture ? 1 : height) / copy.height);
        set('content_light', Number(this.light));
        set('content_opacity', this.opacity);
        const node = Clutter.PipelineNode.new(pipeline);
        root.add_child(node);
        node.add_texture_rectangle(sheet.box, ...sheet.crop);
    }
});
export type WindowGlass = InstanceType<typeof WindowGlass>;
