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

/**
 * Clips a window actor to rounded corners. The uniforms are the window size and the radius, in logical pixels;
 * the caller keeps them up to date with `set_uniform_value`.
 */
export const PipCornerEffect = registerUniqueClass(GObject, 'PipCornerEffect',
class PipCornerEffect extends Clutter.ShaderEffect {
  vfunc_get_static_snippet(): Cogl.Snippet {
    return (snippet ??= Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, declarations, code));
  }
});
