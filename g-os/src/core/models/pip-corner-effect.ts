import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import {registerUniqueClass} from '../../common/models/register-unique-class.ts';

const declarations = `
uniform float pip_width;
uniform float pip_height;
uniform float pip_radius;
`;

// Signed distance to a rounded rectangle centred on the window: pixels outside it become transparent.
const code = `
vec2 size = vec2(pip_width, pip_height);
vec2 p = cogl_tex_coord_in[0].st * size - size * 0.5;
vec2 q = abs(p) - (size * 0.5 - vec2(pip_radius));
float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - pip_radius;
cogl_color_out *= 1.0 - smoothstep(-0.5, 0.5, dist);
`;

/** Shared by every effect: Cogl compiles one program for each snippet object, even with the same source. */
let snippet: Cogl.Snippet | null = null;

/** GJS would pass a whole number as an integer, which the shader does not read. */
function float(value: number): GObject.Value {
  const result = new GObject.Value();
  result.init(GObject.TYPE_FLOAT);
  result.set_float(value);
  return result;
}

/** Clips an actor to rounded corners; the caller keeps its shape up to date with `setShape`. */
export const PipCornerEffect = registerUniqueClass(GObject, 'PipCornerEffect',
class PipCornerEffect extends Clutter.ShaderEffect {
  vfunc_get_static_snippet(): Cogl.Snippet {
    return (snippet ??= Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, declarations, code));
  }

  /** The size of the actor and the radius, in logical pixels. */
  setShape(width: number, height: number, radius: number): void {
    this.set_uniform_value('pip_width', float(width) as any);
    this.set_uniform_value('pip_height', float(height) as any);
    this.set_uniform_value('pip_radius', float(radius) as any);
  }
});
