import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Mtk from 'gi://Mtk';
import { registerUniqueClass } from 'gnome-extension-framework/runtime';
import type { ShownZone } from '../models/living-picture.ts';

const DECLARATIONS = `
uniform float time;
uniform float reach;
uniform float embers;
uniform float aspect;
uniform float shown;
uniform float ember_red;
uniform float ember_green;
uniform float ember_blue;
`;

// The picture flows along its strokes: two copies of it move away, each one back at its start while the other hides it. They do not
// start together everywhere, or the whole would seem to breathe. Its light wavers, and embers go up. A still point is
// transparent: the wallpaper of GNOME is under it.
const CODE = `
vec2 uv = cogl_tex_coord_in[0].st;
vec4 map = texture2D(cogl_sampler1, uv);
vec2 way = (map.rg * 2.0 - 1.0) * vec2(1.0, aspect) * reach * map.b;
float first = fract(time * 0.2 + 0.35 * sin(uv.x * 9.0 + 2.0 * sin(uv.y * 7.0)));
float second = fract(first + 0.5);
vec3 color = mix(texture2D(cogl_sampler0, uv - way * (first - 0.5)).rgb, texture2D(cogl_sampler0, uv - way * (second - 0.5)).rgb, abs(first - 0.5) * 2.0);
float waver = sin(uv.x * 23.0 + time * 0.9 + 3.0 * sin(uv.y * 11.0 + time * 1.3)) * sin(uv.y * 17.0 + time * 1.7);
color *= 1.0 + 0.16 * map.b * waver;
vec2 grid = uv * vec2(1.0, 1.0 / aspect) * 26.0 + vec2(0.35 * sin(time * 0.5 + uv.y * 9.0), time * 0.55);
vec2 cell = floor(grid);
float chance = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
if (embers > 0.5 && chance > 0.8) {
    vec2 away = fract(grid) - 0.5 - 0.5 * vec2(fract(chance * 57.0) - 0.5, fract(chance * 91.0) - 0.5);
    float far = dot(away, away);
    float glow = (0.9 * exp(-far * 700.0) + 0.16 * exp(-far * 60.0)) * (0.55 + 0.45 * sin(time * 2.5 + chance * 60.0));
    color += vec3(ember_red, ember_green, ember_blue) * glow * smoothstep(0.1, 0.4, map.b);
}
float seen = smoothstep(0.08, 0.25, map.b) * shown;
cogl_color_out = vec4(min(color, vec3(1.0)) * seen, seen);
`;

let snippet: Cogl.Snippet | null = null;

export interface LivingLook {
  /** How far the picture moves, as a part of its width. */
  readonly reach: number;
  readonly embers: boolean;
  /** The colour of the embers, each channel from 0 to 1. */
  readonly color: readonly [red: number, green: number, blue: number];
}

/** Draws the moving parts of a wallpaper over it, and only them. */
export const LivingEffect = registerUniqueClass(GObject, 'LivingEffect',
class LivingEffect extends Clutter.Effect {
  private pipeline: Cogl.Pipeline | null = null;
  private zones: readonly ShownZone[] = [];
  /** False between a new time and its painting: a screen that is off paints nothing, and asks for nothing more. */
  painted = true;

  prepare(picture: Cogl.Texture, map: Cogl.Texture, zones: readonly ShownZone[], aspect: number): void {
    snippet ??= Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, DECLARATIONS, CODE);
    const pipeline = this.pipeline = Cogl.Pipeline.new(global.stage.get_context().get_backend().get_cogl_context());
    pipeline.set_layer_texture(0, picture);
    pipeline.set_layer_texture(1, map);
    pipeline.add_snippet(snippet);
    this.zones = zones;
    this.uniform('aspect', aspect);
    this.uniform('shown', 0);
  }

  look({ reach, embers, color }: LivingLook): void {
    this.uniform('reach', reach);
    this.uniform('embers', Number(embers));
    for (const [index, name] of ['ember_red', 'ember_green', 'ember_blue'].entries()) this.uniform(name, color[index]!);
  }

  /** Goes to a time, in seconds; `shown` goes from 0 to 1 when the movement begins. */
  go(time: number, shown: number): void {
    const actor = this.get_actor();
    if (!actor) return;
    this.uniform('time', time);
    this.uniform('shown', shown);
    this.painted = false;
    for (const { place } of this.zones) actor.queue_redraw_with_clip(new Mtk.Rectangle(place));
  }

  private uniform(name: string, value: number): void {
    const { pipeline } = this;
    pipeline?.set_uniform_1f(pipeline.get_uniform_location(name), value);
  }

  vfunc_paint_node(root: Clutter.PaintNode, _context: Clutter.PaintContext): void {
    const actor = this.get_actor();
    root.add_child(Clutter.ActorNode.new(actor, -1));
    this.painted = true;
    // While a wallpaper fades into another, its movement would show through.
    if (!this.pipeline || actor.get_paint_opacity() < 255) return;
    const node = Clutter.PipelineNode.new(this.pipeline);
    root.add_child(node);
    for (const { place, part } of this.zones) {
      node.add_texture_rectangle(new Clutter.ActorBox({ x1: place.x, y1: place.y, x2: place.x + place.width, y2: place.y + place.height }),
        part.x, part.y, part.x + part.width, part.y + part.height);
    }
  }
});
export type LivingEffect = InstanceType<typeof LivingEffect>;
