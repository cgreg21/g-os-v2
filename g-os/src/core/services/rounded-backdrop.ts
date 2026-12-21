import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Mtk from 'gi://Mtk';
import {backdropPadding, redrawBackdrop, registerBackdrop, unregisterBackdrop} from './backdrop-registry.js';
import {maskDeclarations, maskCode, type Capture, type PixelRect} from './backdrop-shaders.js';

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

/**
 * Blurs what is behind an actor, within its rounded corners. Like GNOME's own blur of windows, it reads pixels
 * around the actor too, so that something coming close fades in instead of popping up at the edge.
 */
export const RoundedBackdrop = GObject.registerClass(
class RoundedBackdrop extends Clutter.Effect {
    private input: Cogl.Offscreen | null = null;
    private output: Cogl.Offscreen | null = null;
    private inputPipeline: Cogl.Pipeline | null = null;
    private outputPipeline: Cogl.Pipeline | null = null;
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
        const redraw = () => redrawBackdrop(this);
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
        let capture = this.captures.get(source);
        if (!capture || capture.width !== width || capture.height !== height) {
            const texture = Cogl.Texture2D.new_with_size(cogl, width, height);
            texture.set_auto_mipmap(false);
            const framebuffer = Cogl.Offscreen.new_with_texture(texture);
            if (!framebuffer.allocate())
                throw new Error('backdrop capture framebuffer allocation failed');
            framebuffer.clear4f(Cogl.BufferBit.COLOR, 0, 0, 0, 0);
            const outputTexture = Cogl.Texture2D.new_with_size(cogl, width, height);
            const output = Cogl.Offscreen.new_with_texture(outputTexture);
            if (!output.allocate())
                throw new Error('backdrop output framebuffer allocation failed');
            output.orthographic(0, 0, width, height, -1, 1);
            capture = {framebuffer, output, width, height, x, y, usedWidth, usedHeight, valid: false};
            this.captures.set(source, capture);
        }
        if (capture.x !== x || capture.y !== y ||
            capture.usedWidth !== usedWidth || capture.usedHeight !== usedHeight) {
            Object.assign(capture, {x, y, usedWidth, usedHeight, valid: false});
            capture.framebuffer.clear4f(Cogl.BufferBit.COLOR, 0, 0, 0, 0);
        }
        this.input = capture.framebuffer;
        this.output = capture.output;
        this.inputPipeline ??= Cogl.Pipeline.new(cogl);
        this.inputPipeline.set_layer_texture(0, this.input.get_texture());
        if (!this.outputPipeline) {
            this.outputPipeline = Cogl.Pipeline.new(cogl);
            this.outputPipeline.add_snippet(Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, maskDeclarations, maskCode));
        }
        this.outputPipeline.set_layer_texture(0, this.output.get_texture());
        this.textureWidth = width;
        this.textureHeight = height;
        return capture;
    }

    /**
     * Copies the pixels behind the actor. Damaged ones have just been painted, without the actor. The others
     * come from the previous captures or, around the actor, from what the screen shows until the next frame.
     */
    private captureBackground(capture: Capture, inner: PixelRect, context: Clutter.PaintContext,
        originX: number, originY: number, scale: number) {
        const source = context.get_framebuffer();
        const damage = context.get_redraw_clip();
        const bounds = new Mtk.Rectangle({
            x: capture.x, y: capture.y, width: capture.usedWidth, height: capture.usedHeight,
        });
        const remaining = Mtk.Region.create_rectangle(bounds);
        let affected = false;
        const copy = (x: number, y: number, right: number, bottom: number) => {
            if (right <= x || bottom <= y)
                return;
            if (!source.blit(capture.framebuffer, x, y, x - capture.x, y - capture.y, right - x, bottom - y))
                throw new Error('backdrop framebuffer copy failed');
        };
        const refresh = (x: number, y: number, right: number, bottom: number) => {
            const left = Math.max(x, bounds.x);
            const top = Math.max(y, bounds.y);
            right = Math.min(right, bounds.x + bounds.width);
            bottom = Math.min(bottom, bounds.y + bounds.height);
            if (right <= left || bottom <= top)
                return;
            copy(left, top, right, bottom);
            remaining.subtract_rectangle(new Mtk.Rectangle({x: left, y: top, width: right - left, height: bottom - top}));
        };
        if (!damage) {
            affected = true;
            refresh(bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height);
        } else {
            // Fractional redraw clips are rounded outwards to logical pixels by Mutter.
            // Only reuse pixels safely inside an internal clip edge; refresh the rest next frame.
            const inset = Number.isInteger(scale) ? 0 : scale;
            eachRectangle(damage, rect => {
                const left = (rect.x - originX) * scale;
                const top = (rect.y - originY) * scale;
                const right = (rect.x + rect.width - originX) * scale;
                const bottom = (rect.y + rect.height - originY) * scale;
                affected ||= Math.floor(left) < bounds.x + bounds.width &&
                    Math.floor(top) < bounds.y + bounds.height &&
                    Math.ceil(right) > bounds.x && Math.ceil(bottom) > bounds.y;
                refresh(
                    Math.floor(left) <= bounds.x ? bounds.x : Math.ceil(left + inset),
                    Math.floor(top) <= bounds.y ? bounds.y : Math.ceil(top + inset),
                    Math.ceil(right) >= bounds.x + bounds.width ? bounds.x + bounds.width : Math.floor(right - inset),
                    Math.ceil(bottom) >= bounds.y + bounds.height ? bounds.y + bounds.height : Math.floor(bottom - inset));
            });
        }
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
            eachRectangle(remaining, rect => copy(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height));
            capture.valid = true;
        }
        return true;
    }

    private setUniform(name: string, value: number, pipeline: Cogl.Pipeline) {
        let uniform = this.uniforms.get(name);
        if (uniform && uniform.value === value)
            return;
        if (!uniform) {
            uniform = {location: pipeline.get_uniform_location(name), value};
            this.uniforms.set(name, uniform);
        }
        pipeline.set_uniform_1f(uniform.location, value);
        uniform.value = value;
    }

    vfunc_paint_node(root: Clutter.PaintNode, context: Clutter.PaintContext) {
        const actor = this.get_actor();
        if (!actor)
            return;
        const continuePainting = () => root.add_child(Clutter.ActorNode.new(actor, -1));
        if (this.skipOpaque && actor.get_paint_opacity() === 255) {
            continuePainting();
            return;
        }
        const [x, y] = actor.get_transformed_position();
        const [width, height] = actor.get_transformed_size();
        const [localWidth, localHeight] = actor.get_size();
        if (width <= 0 || height <= 0 || localWidth <= 0 || localHeight <= 0) {
            continuePainting();
            return;
        }
        const framebuffer = context.get_framebuffer();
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
        if (!view) {
            if (!this.reportedView) {
                this.reportedView = true;
                console.warn(`G-OS blur: no matching view, framebuffer=${framebuffer.get_width()}x${framebuffer.get_height()}, views=${views.map(candidate => `${candidate.get_framebuffer().get_width()}x${candidate.get_framebuffer().get_height()}`)}`);
            }
            continuePainting();
            return;
        }
        const layout = Mtk.Rectangle.new_empty();
        view.get_layout(layout);
        const scale = scaledFullStage ? screenshotScale : view.get_scale();
        const originX = fullStage ? 0 : layout.x;
        const originY = fullStage ? 0 : layout.y;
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
            if (!this.captureBackground(capture, inner, context, originX, originY, scale)) {
                continuePainting();
                return;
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
        const pipeline = this.outputPipeline!;
        this.setUniform('surface_width', localWidth, pipeline);
        this.setUniform('surface_height', localHeight, pipeline);
        this.setUniform('clip_x', clipX, pipeline);
        this.setUniform('clip_y', clipY, pipeline);
        // The shader receives cropped UVs, so its coordinate extent includes allocation padding.
        this.setUniform('texture_width', this.textureWidth * unitX, pipeline);
        this.setUniform('texture_height', this.textureHeight * unitY, pipeline);
        this.setUniform('corner_top_left', this.cornerRadii?.[0] ?? this.cornerRadius, pipeline);
        this.setUniform('corner_top_right', this.cornerRadii?.[1] ?? this.cornerRadius, pipeline);
        this.setUniform('corner_bottom_left', this.cornerRadii?.[2] ?? this.cornerRadius, pipeline);
        this.setUniform('corner_bottom_right', this.cornerRadii?.[3] ?? this.cornerRadius, pipeline);
        this.setUniform('pixel_scale', scale * width / localWidth, pipeline);
        this.setUniform('surface_opacity', actor.get_paint_opacity() / 255, pipeline);
        this.setUniform('saturation', this.look.saturation, pipeline);
        this.setUniform('noise', this.look.noise, pipeline);

        // Only the actor's own rectangle is shown: the pixels around it only feed the blur.
        const [left, top] = [x1 - sourceX, y1 - sourceY];
        const outputBox = new Clutter.ActorBox({
            x1: clipX + left * unitX, y1: clipY + top * unitY,
            x2: clipX + (left + inner.width) * unitX, y2: clipY + (top + inner.height) * unitY,
        });
        const textureBox = new Clutter.ActorBox({x1: 0, y1: 0, x2: textureWidth, y2: textureHeight});
        const output = Clutter.LayerNode.new_to_framebuffer(this.output!, pipeline);
        root.add_child(output);
        output.add_texture_rectangle(outputBox, left / this.textureWidth, top / this.textureHeight,
            (left + inner.width) / this.textureWidth, (top + inner.height) / this.textureHeight);
        const blur = Clutter.BlurNode.new(textureWidth, textureHeight, radius);
        output.add_child(blur);
        blur.add_rectangle(textureBox);
        const input = Clutter.PipelineNode.new(this.inputPipeline!);
        blur.add_child(input);
        input.add_texture_rectangle(textureBox, 0, 0, textureWidth / this.textureWidth, textureHeight / this.textureHeight);
        continuePainting();
    }
});
