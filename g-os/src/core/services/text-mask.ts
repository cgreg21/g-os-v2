import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import Pango from 'gi://Pango';
import {countTextures} from './backdrop-registry.js';

/** What a mask was drawn for: it is kept until one of them changes. */
type Drawn = {layout: Pango.Layout; serial: number; place: string};

/** The letters again, white and opaque: their own colour is painted over the blur, and may be see-through. */
function opaqueLetters(layout: Pango.Layout): Pango.Layout {
    const letters = layout.copy();
    const attributes = layout.get_attributes()?.copy() ?? new Pango.AttrList();
    attributes.change(Pango.attr_foreground_new(0xffff, 0xffff, 0xffff));
    attributes.change(Pango.attr_foreground_alpha_new(0xffff));
    letters.set_attributes(attributes);
    return letters;
}

/** The letters of a text as a texture, opaque where they are, to cut a blur to their shape. */
export class TextMask {
    private framebuffer: Cogl.Offscreen | null = null;
    private drawn: Drawn | null = null;

    constructor(private readonly text: Clutter.Text) {}

    /** The part `box` of the text, in its own units, on `width` x `height` pixels. */
    draw(box: Clutter.ActorBox, width: number, height: number, context: Clutter.PaintContext): Cogl.Texture {
        const {text} = this;
        const layout = text.get_layout();
        const serial = layout.get_serial();
        const scale = text.get_resource_scale();
        const [x, y] = text.get_layout_offsets();
        const place = [box.x1, box.y1, box.x2, box.y2, width, height, scale, x, y].join(' ');
        const {drawn} = this;
        if (this.framebuffer && drawn?.layout === layout && drawn.serial === serial && drawn.place === place)
            return this.framebuffer.get_texture();
        const framebuffer = this.prepare(width, height);
        // The layout is as large as the letters on the screen, not in the units of the text.
        framebuffer.orthographic(box.x1 * scale, box.y1 * scale, box.x2 * scale, box.y2 * scale, -1, 1);
        framebuffer.clear4f(Cogl.BufferBit.COLOR, 0, 0, 0, 0);
        const white = new Cogl.Color({red: 255, green: 255, blue: 255, alpha: 255});
        const letters = Clutter.TextNode.new(opaqueLetters(layout), white);
        letters.add_rectangle(new Clutter.ActorBox({x1: x, y1: y, x2: Math.max(box.x2 * scale, x + 1), y2: Math.max(box.y2 * scale, y + 1)}));
        const node = Clutter.LayerNode.new_to_framebuffer(framebuffer, Cogl.Pipeline.new(coglContext()));
        node.add_child(letters);
        node.paint(context);
        this.drawn = {layout, serial, place};
        return framebuffer.get_texture();
    }

    private prepare(width: number, height: number): Cogl.Offscreen {
        const {framebuffer} = this;
        if (framebuffer?.get_width() === width && framebuffer.get_height() === height)
            return framebuffer;
        const created = Cogl.Offscreen.new_with_texture(Cogl.Texture2D.new_with_size(coglContext(), width, height));
        if (!created.allocate())
            throw new Error('text mask framebuffer allocation failed');
        countTextures(width, height, 1);
        return this.framebuffer = created;
    }
}

const coglContext = () => global.stage.get_context().get_backend().get_cogl_context();
