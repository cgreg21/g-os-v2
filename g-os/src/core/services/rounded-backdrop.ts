import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Mtk from 'gi://Mtk';
import {backdropPadding, backdropsPaused, countTextures, currentGlass, currentQuality, redrawBackdrop, refreshKeptLater, registerBackdrop, unregisterBackdrop} from './backdrop-registry.js';
import {reducedSize} from '../models/backdrop-quality.js';
import {lens, type Liquid} from '../models/liquid-glass.js';
import {sharedGlass, type GlassLook} from '../models/glass-look.js';
import {logicalArea} from '../models/backdrop-areas.js';
import {mainScreen, stageViewOf} from './stage-view.js';
import type {TextMask} from './text-mask.js';
import {liquidCode, liquidDeclarations, maskDeclarations, maskCode, type Capture, type PixelRect} from './backdrop-shaders.js';

/** Shared by every backdrop: Cogl compiles one program for each snippet object, even with the same source. */
const snippets = new Map<boolean, Cogl.Snippet>();

function maskSnippet(liquid: boolean): Cogl.Snippet {
    const snippet = snippets.get(liquid) ?? Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT,
        liquid ? liquidDeclarations : maskDeclarations, liquid ? liquidCode : maskCode);
    snippets.set(liquid, snippet);
    return snippet;
}

/** The saturation and grain that GNOME gives to the blur behind windows, so that every blur looks the same. */
function nativeBlurLook(): {saturation: number; noise: number} {
    const compositor = global.compositor as unknown as {get_background_blur_params?(): [number, number, number]};
    const [, saturation, noise] = compositor.get_background_blur_params?.() ?? [0, 1.25, 0.015];
    return {saturation, noise};
}

function eachRectangle(region: Mtk.Region, visit: (rect: Mtk.Rectangle) => void): void {
    const iterator = new Mtk.RegionIterator();
    for (iterator.init(region); !iterator.at_end(); iterator.next())
        visit(iterator.rectangle);
}

/** Whether an actor and all those it is in are shown, whatever is mapped for the time of a copy. */
function isShown(actor: Clutter.Actor | null): boolean {
    for (let next = actor; next; next = next.get_parent()) {
        if (!next.visible)
            return false;
    }
    return true;
}

/**
 * Blurs what is behind an actor, within its rounded corners. Like GNOME's own blur of windows, it reads pixels
 * around the actor too, so that something coming close fades in instead of popping up at the edge.
 */
export const RoundedBackdrop = GObject.registerClass(
class RoundedBackdrop extends Clutter.Effect {
    private outputPipeline: Cogl.Pipeline | null = null;
    private outputLiquid = false;
    private textureWidth = 0;
    private textureHeight = 0;
    private uniforms = new Map<string, {location: number; value: number}>();
    private tracked: {actor: Clutter.Actor; signals: number[]} | null = null;
    private reportedView = false;
    private captures = new WeakMap<Cogl.Framebuffer, Capture>();
    private reportedCaptureFailure = false;
    blurRadius = 12;
    cornerRadius = 0;
    cornerRadii: [number, number, number, number] | null = null;
    skipOpaque = false;
    /** A copy of the actor, as in the overview, is elsewhere on the screen: what is behind the actor is not behind it. */
    skipCopies = false;
    /** Cuts the blur to the letters of the actor, a text, instead of its rectangle. */
    letters: TextMask | null = null;
    /** Shows the blur progressively across the actor: `x * px + y * py + offset`, from 0 (nothing) to 1. */
    ramp: {readonly x: number; readonly y: number; readonly offset: number} | null = null;
    /** How many blurs, this one included, cover one another to make a single one: they share its look. */
    layers = 1;
    level: number | null = null;
    version = 0;
    /**
     * Another extension may animate a whole window through a shader (Burn My Windows): the window is then painted into
     * a picture of its own, often enlarged. The blur still reads the screen, `screen`, at the `place` of the actor.
     */
    screen: Cogl.Framebuffer | null = null;
    place: (() => PixelRect) | null = null;

    private readonly look = nativeBlurLook();

    vfunc_set_actor(actor: Clutter.Actor | null) {
        const {tracked} = this;
        this.tracked = null;
        if (tracked) {
            for (const signal of tracked.signals)
                tracked.actor.disconnect(signal);
        }
        super.vfunc_set_actor(actor);
        if (!actor) {
            unregisterBackdrop(this);
            return;
        }
        registerBackdrop(this);
        // To paint a copy of a window that is not on the screen (the overview, a minimised one), the Shell maps the window for
        // the time of the painting: asking for a frame there would ask for one at each frame, for as long as the copy shows.
        const redraw = () => {
            if (isShown(actor))
                redrawBackdrop(this);
        };
        this.tracked = {actor, signals: ['notify::allocation', 'notify::mapped'].map(signal => (actor as any).connect(signal, redraw))};
        this.tracked.signals.push(actor.connect('destroy', () => {
            // The actor drops its handlers itself.
            this.tracked = null;
            unregisterBackdrop(this);
        }));
    }

    private prepare(width: number, height: number, source: Cogl.Framebuffer, x: number, y: number) {
        const usedWidth = width;
        const usedHeight = height;
        width = Math.ceil(width / 32) * 32;
        height = Math.ceil(height / 32) * 32;
        const cogl = global.stage.get_context().get_backend().get_cogl_context();
        const {reduction} = currentQuality();
        let capture = this.captures.get(source);
        if (!capture || capture.width !== width || capture.height !== height || capture.reduction !== reduction) {
            const texture = Cogl.Texture2D.new_with_size(cogl, width, height);
            texture.set_auto_mipmap(false);
            const framebuffer = Cogl.Offscreen.new_with_texture(texture);
            if (!framebuffer.allocate())
                throw new Error('backdrop capture framebuffer allocation failed');
            framebuffer.clear4f(Cogl.BufferBit.COLOR, 0, 0, 0, 0);
            const [outputWidth, outputHeight] = [reducedSize(width, reduction), reducedSize(height, reduction)];
            const outputTexture = Cogl.Texture2D.new_with_size(cogl, outputWidth, outputHeight);
            const output = Cogl.Offscreen.new_with_texture(outputTexture);
            if (!output.allocate())
                throw new Error('backdrop output framebuffer allocation failed');
            // In pixels of the capture, whatever the size of the texture.
            output.orthographic(0, 0, width, height, -1, 1);
            capture = {framebuffer, output, reduction, width, height, x, y, usedWidth, usedHeight, valid: false, blurred: 0, version: 0, blur: null};
            this.captures.set(source, capture);
            countTextures(width, height, 1);
            countTextures(outputWidth, outputHeight, 1);
        }
        if (capture.x !== x || capture.y !== y ||
            capture.usedWidth !== usedWidth || capture.usedHeight !== usedHeight) {
            Object.assign(capture, {x, y, usedWidth, usedHeight, valid: false, blurred: 0});
            capture.framebuffer.clear4f(Cogl.BufferBit.COLOR, 0, 0, 0, 0);
        }
        const liquid = this.liquid() !== null;
        if (!this.outputPipeline || this.outputLiquid !== liquid) {
            this.outputLiquid = liquid;
            this.uniforms.clear();
            this.outputPipeline = Cogl.Pipeline.new(cogl);
            this.outputPipeline.add_snippet(maskSnippet(liquid));
        }
        this.outputPipeline.set_layer_texture(0, capture.output.get_texture());
        if (liquid)
            this.outputPipeline.set_layer_texture(1, capture.framebuffer.get_texture());
        this.textureWidth = width;
        this.textureHeight = height;
        return capture;
    }

    /**
     * Copies the pixels behind the actor. Damaged ones have just been painted, without the actor. The others
     * come from the previous captures or, around the actor, from what the screen shows until the next frame.
     */
    private captureBackground(capture: Capture, inner: PixelRect, source: Cogl.Framebuffer, context: Clutter.PaintContext,
        originX: number, originY: number, scale: number) {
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
            redrawBackdrop(this);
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

    /**
     * Blurs a capture into its output. The nodes are kept with the capture: a blur node owns textures as large as
     * itself, which JavaScript only gives back when it collects its garbage. One for each frame fills the memory.
     */
    private blurCapture(capture: Capture, radius: number, context: Clutter.PaintContext) {
        const {usedWidth, usedHeight, width, height, reduction} = capture;
        let {blur} = capture;
        if (blur?.width !== usedWidth || blur.height !== usedHeight || blur.radius !== radius) {
            const pipeline = Cogl.Pipeline.new(global.stage.get_context().get_backend().get_cogl_context());
            pipeline.set_layer_texture(0, capture.framebuffer.get_texture());
            const [blurWidth, blurHeight] = [reducedSize(usedWidth, reduction), reducedSize(usedHeight, reduction)];
            const input = Clutter.PipelineNode.new(pipeline);
            input.add_texture_rectangle(new Clutter.ActorBox({x1: 0, y1: 0, x2: blurWidth, y2: blurHeight}), 0, 0, usedWidth / width, usedHeight / height);
            const blurred = Clutter.BlurNode.new(blurWidth, blurHeight, radius / reduction);
            // Enlarged, the last pixels mix with those after them: the first rectangle puts nearly the same there.
            for (const spill of reduction > 1 ? [reduction, 0] : [0])
                blurred.add_rectangle(new Clutter.ActorBox({x1: 0, y1: 0, x2: usedWidth + spill, y2: usedHeight + spill}));
            blurred.add_child(input);
            // Without a rectangle of its own, this node only paints into the output.
            const node = Clutter.LayerNode.new_to_framebuffer(capture.output, pipeline);
            node.add_child(blurred);
            blur = capture.blur = {node, width: usedWidth, height: usedHeight, radius};
            countTextures(blurWidth, blurHeight, 2);
        }
        blur.node.paint(context);
    }

    /** The rim of the glass: a text or a progressive blur has none. */
    private liquid(): Liquid | null {
        return !this.letters && !this.ramp ? currentGlass().liquid : null;
    }

    /** The chosen look, over the one of GNOME. */
    private glass(): GlassLook {
        const glass = currentGlass();
        return sharedGlass({...glass, saturation: glass.saturation * this.look.saturation}, this.layers);
    }

    private setUniform(name: string, value: number) {
        const uniform = this.uniforms.get(name);
        if (uniform?.value === value)
            return;
        const location = uniform?.location ?? this.outputPipeline!.get_uniform_location(name);
        this.outputPipeline!.set_uniform_1f(location, value);
        this.uniforms.set(name, {location, value});
    }

    vfunc_paint_node(root: Clutter.PaintNode, context: Clutter.PaintContext) {
        const actor = this.get_actor();
        if (!actor)
            return;
        const continuePainting = () => root.add_child(Clutter.ActorNode.new(actor, -1));
        if (backdropsPaused() || this.skipOpaque && actor.get_paint_opacity() === 255 || this.skipCopies && actor.is_in_clone_paint()) {
            continuePainting();
            return;
        }
        let [x, y] = actor.get_transformed_position();
        let [width, height] = actor.get_transformed_size();
        const [localWidth, localHeight] = actor.get_size();
        if (width <= 0 || height <= 0 || localWidth <= 0 || localHeight <= 0) {
            continuePainting();
            return;
        }
        let framebuffer = context.get_framebuffer();
        let view = stageViewOf(actor, framebuffer);
        // The picture of an animated window serves every screen it touches, even by its shadow, but it may be painted for
        // the one that hardly shows it: what is behind the window is then not painted yet on its own screen.
        let early = false;
        if (!view && this.screen && this.place) {
            const place = this.place();
            ({x, y, width, height} = place);
            framebuffer = mainScreen(place);
            view = stageViewOf(actor, framebuffer);
            early = framebuffer !== this.screen;
        }
        if (!view) {
            // The shadow of a text is made from a picture of the text: there is nothing behind it.
            if (!this.reportedView && !this.letters) {
                this.reportedView = true;
                console.warn(`G-OS blur: no matching view, framebuffer=${framebuffer.get_width()}x${framebuffer.get_height()}, views=${actor.peek_stage_views().map(candidate => `${candidate.get_framebuffer().get_width()}x${candidate.get_framebuffer().get_height()}`)}`);
            }
            continuePainting();
            return;
        }
        const {scale, originX, originY} = view;
        const x1 = Math.max(0, Math.floor((x - originX) * scale));
        const y1 = Math.max(0, Math.floor((y - originY) * scale));
        const x2 = Math.min(framebuffer.get_width(), Math.ceil((x + width - originX) * scale));
        const y2 = Math.min(framebuffer.get_height(), Math.ceil((y + height - originY) * scale));
        if (x2 <= x1 || y2 <= y1) {
            continuePainting();
            return;
        }
        const radius = this.blurRadius * scale;
        const padding = backdropPadding(radius);
        const sourceX = Math.max(0, x1 - padding);
        const sourceY = Math.max(0, y1 - padding);
        const textureWidth = Math.min(framebuffer.get_width(), x2 + padding) - sourceX;
        const textureHeight = Math.min(framebuffer.get_height(), y2 + padding) - sourceY;
        // Local units of the actor, for the output rectangle and the shader.
        const unitX = localWidth / width / scale;
        const unitY = localHeight / height / scale;
        const clipX = (originX - x) * localWidth / width + sourceX * unitX;
        const clipY = (originY - y) * localHeight / height + sourceY * unitY;
        const inner = {x: x1, y: y1, width: x2 - x1, height: y2 - y1};
        try {
            const capture = this.prepare(textureWidth, textureHeight, framebuffer, sourceX, sourceY);
            const kept = capture.valid && capture.blurred === radius && (early || capture.version === this.version);
            if (kept) {
                refreshKeptLater(this);
            } else if (early) {
                continuePainting();
                return;
            } else {
                Object.assign(capture, {blurred: radius, version: this.version});
                if (!this.captureBackground(capture, inner, framebuffer, context, originX, originY, scale)) {
                    continuePainting();
                    return;
                }
                this.blurCapture(capture, radius, context);
            }
        } catch (error) {
            this.captures.delete(framebuffer);
            if (!this.reportedCaptureFailure) {
                this.reportedCaptureFailure = true;
                console.warn(`G-OS blur: background capture failed; blur suppressed (${String(error)})`);
            }
            continuePainting();
            return;
        }
        this.setUniform('surface_width', localWidth);
        this.setUniform('surface_height', localHeight);
        this.setUniform('clip_x', clipX);
        this.setUniform('clip_y', clipY);
        // The shader receives cropped UVs, so its coordinate extent includes allocation padding.
        this.setUniform('texture_width', this.textureWidth * unitX);
        this.setUniform('texture_height', this.textureHeight * unitY);
        this.setUniform('corner_top_left', this.cornerRadii?.[0] ?? this.cornerRadius);
        this.setUniform('corner_top_right', this.cornerRadii?.[1] ?? this.cornerRadius);
        this.setUniform('corner_bottom_left', this.cornerRadii?.[2] ?? this.cornerRadius);
        this.setUniform('corner_bottom_right', this.cornerRadii?.[3] ?? this.cornerRadius);
        this.setUniform('pixel_scale', scale * width / localWidth);
        this.setUniform('surface_opacity', actor.get_paint_opacity() / 255);
        const {tint, strength, brightness, saturation, grain} = this.glass();
        this.setUniform('saturation', saturation);
        this.setUniform('noise', this.look.noise * Math.min(1, grain));
        this.setUniform('grain', this.look.noise * Math.max(0, grain - 1));
        this.setUniform('brightness', brightness);
        this.setUniform('tint_red', tint[0] / 255);
        this.setUniform('tint_green', tint[1] / 255);
        this.setUniform('tint_blue', tint[2] / 255);
        this.setUniform('tint_strength', strength);
        this.setUniform('ramp_x', this.ramp?.x ?? 0);
        this.setUniform('ramp_y', this.ramp?.y ?? 0);
        this.setUniform('ramp_offset', this.ramp?.offset ?? 1);

        const liquid = this.liquid();
        if (liquid) {
            const sides = {left: x1 <= 0, top: y1 <= 0, right: x2 >= framebuffer.get_width(), bottom: y2 >= framebuffer.get_height()};
            for (const [name, value] of Object.entries(lens(liquid, localWidth, localHeight, sides)))
                this.setUniform(name, value);
        }

        // Only the actor's own rectangle is shown: the pixels around it only feed the blur.
        const [left, top] = [x1 - sourceX, y1 - sourceY];
        const outputBox = new Clutter.ActorBox({
            x1: clipX + left * unitX, y1: clipY + top * unitY,
            x2: clipX + (left + inner.width) * unitX, y2: clipY + (top + inner.height) * unitY,
        });
        // Over the whole rectangle, and multiplied by the blur: what Cogl does by itself with a second layer.
        if (this.letters)
            this.outputPipeline!.set_layer_texture(1, this.letters.draw(outputBox, inner.width, inner.height, context));
        const output = Clutter.PipelineNode.new(this.outputPipeline!);
        root.add_child(output);
        output.add_texture_rectangle(outputBox, left / this.textureWidth, top / this.textureHeight,
            (left + inner.width) / this.textureWidth, (top + inner.height) / this.textureHeight);
        continuePainting();
    }
});
export type RoundedBackdrop = InstanceType<typeof RoundedBackdrop>;
