import { registerUniqueClass } from 'gnome-extension-framework/runtime';
import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';

// `cogl_sampler` is only declared in the texture lookup hook, not in the fragment hook where this runs: the shader
// then fails to compile and the icon disappears. The icon's own texture is bound to unit 0, so `icon_tex` reads it.
const declarations = `
uniform sampler2D icon_tex;
uniform float icon_width;
uniform float icon_height;
uniform float icon_strength;
`;

// The shadow is the alpha of the icon itself, averaged over a 5x5 grid and moved 2 px down: it follows the
// contour of the glyph, not its box. It is black and placed under the icon, so the icon colours are unchanged.
const code = `
// Before the icon is allocated its size is 0: dividing by it gives NaN, which turns the whole icon transparent.
vec2 size = max(vec2(icon_width, icon_height), vec2(1.0));
vec2 uv = cogl_tex_coord_in[0].st;
float alpha = 0.0;
for (int i = -2; i <= 2; i++) {
  for (int j = -2; j <= 2; j++) {
    vec2 shift = vec2(float(i), float(j)) * 0.75 + vec2(0.0, 2.0);
    alpha += texture2D(icon_tex, uv - shift / size).a;
  }
}
alpha = alpha / 25.0 * icon_strength;
cogl_color_out = vec4(cogl_color_out.rgb, cogl_color_out.a + alpha * (1.0 - cogl_color_out.a));
`;

/** Shared by every effect: Cogl compiles one program for each snippet object, even with the same source. */
let snippet: Cogl.Snippet | null = null;

/**
 * Draws a soft drop shadow under an icon, shaped like the icon. The uniforms are the icon size in logical pixels
 * and the shadow strength (0 to 1); the caller keeps the size up to date with `set_uniform_value`.
 */
export const IconShadowEffect = registerUniqueClass(GObject, 'IconShadowEffect',
class IconShadowEffect extends Clutter.ShaderEffect {
  vfunc_get_static_snippet(): Cogl.Snippet {
    return (snippet ??= Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, declarations, code));
  }
});
