import type Clutter from 'gi://Clutter';
import type Cogl from 'gi://Cogl';

// GLSL snippet and types of RoundedBackdrop: rounded corners, saturation, light, tint, grain and
// progressive edge of the blurred backdrop.

export const maskDeclarations = `
uniform float surface_width;
uniform float surface_height;
uniform float clip_x;
uniform float clip_y;
uniform float texture_width;
uniform float texture_height;
uniform float corner_top_left;
uniform float corner_top_right;
uniform float corner_bottom_left;
uniform float corner_bottom_right;
uniform float pixel_scale;
uniform float surface_opacity;
uniform float saturation;
uniform float noise;
uniform float grain;
uniform float brightness;
uniform float tint_red;
uniform float tint_green;
uniform float tint_blue;
uniform float tint_strength;
uniform float ramp_x;
uniform float ramp_y;
uniform float ramp_offset;
`;

/** Where the pixel is in the surface, and how far it is out of its rounded corners. */
const place = `
vec2 p = vec2(clip_x, clip_y) + cogl_tex_coord_in[0].st * vec2(texture_width, texture_height);
vec4 r = vec4(corner_top_left, corner_top_right, corner_bottom_left, corner_bottom_right);
float factor = min(1.0, min(min(surface_width / max(r.x + r.y, 0.0001),
                                  surface_width / max(r.z + r.w, 0.0001)),
                              min(surface_height / max(r.x + r.z, 0.0001),
                                  surface_height / max(r.y + r.w, 0.0001))));
r = floor(r * factor);
float distance = max(max(-p.x, p.x - surface_width), max(-p.y, p.y - surface_height));
if (p.x < r.x && p.y < r.x)
    distance = max(distance, length(p - vec2(r.x, r.x)) - r.x);
if (p.x > surface_width - r.y && p.y < r.y)
    distance = max(distance, length(p - vec2(surface_width - r.y, r.y)) - r.y);
if (p.x < r.z && p.y > surface_height - r.z)
    distance = max(distance, length(p - vec2(r.z, surface_height - r.z)) - r.z);
if (p.x > surface_width - r.w && p.y > surface_height - r.w)
    distance = max(distance, length(p - vec2(surface_width - r.w, surface_height - r.w)) - r.w);
`;

// The backdrop is opaque, or cut by the letters of a text, with its color already multiplied by alpha. The grain (an interleaved gradient noise)
// hides the bands of a wide blur, with the strength that GNOME uses behind windows. A stronger one is a texture: its
// points are independent, because the other noise would show its lines.
const look = `
float edge = 0.5 / pixel_scale;
vec3 color = mix(vec3(dot(cogl_color_out.rgb, vec3(0.299, 0.587, 0.114))), cogl_color_out.rgb, saturation) * brightness;
color = mix(color, vec3(tint_red, tint_green, tint_blue) * cogl_color_out.a, tint_strength);
float random = 2.0 * fract(52.9829189 * fract(dot(floor(p * pixel_scale), vec2(0.06711056, 0.00583715)))) - 1.0;
color += 0.5 * sign(random) * (1.0 - sqrt(1.0 - abs(random))) * noise * cogl_color_out.a;
vec2 cell = fract(floor(p * pixel_scale) * vec2(0.1031, 0.1030));
cell += dot(cell, cell.yx + 33.33);
color += (fract((cell.x + cell.y) * cell.x) - 0.5) * grain * cogl_color_out.a;
`;

const output = `
cogl_color_out.rgb = clamp(color, vec3(0.0), vec3(cogl_color_out.a));
cogl_color_out *= surface_opacity * (1.0 - smoothstep(-edge, edge, distance)) * smoothstep(0.0, 1.0, dot(p, vec2(ramp_x, ramp_y)) + ramp_offset);
`;

export const maskCode = place + look + output;

export const liquidDeclarations = `${maskDeclarations}
uniform float lens_left;
uniform float lens_top;
uniform float lens_right;
uniform float lens_bottom;
uniform float lens_rim;
uniform float lens_bend;
uniform float lens_shine;
`;

// The rim is a round bevel: flat at its inner side, steeper and steeper towards the edge. It shows the sharp picture, from further inside,
// each colour a little apart. Its own corners are at least as round as it is wide, or the picture would break along
// their diagonal.
const bend = `
vec2 lens_half = 0.5 * vec2(lens_right - lens_left, lens_bottom - lens_top);
vec2 centered = p - vec2(lens_left, lens_top) - lens_half;
vec2 pair = centered.y < 0.0 ? r.xy : r.zw;
float curve = min(max(centered.x < 0.0 ? pair.x : pair.y, lens_rim), min(lens_half.x, lens_half.y));
vec2 corner = abs(centered) - lens_half + curve;
vec2 outward = max(corner, vec2(0.0));
float depth = curve - length(outward) - min(max(corner.x, corner.y), 0.0);
float slope = 1.0 - clamp(depth / lens_rim, 0.0, 1.0);
vec2 normal = outward / max(length(outward), 0.0001) * sign(centered);
vec2 uv = cogl_tex_coord_in[0].st;
vec2 shift = -normal * lens_bend * slope * slope / vec2(texture_width, texture_height);
cogl_color_out = texture2D(cogl_sampler0, uv + shift);
if (slope > 0.0) {
    vec3 sharp = vec3(texture2D(cogl_sampler1, uv + shift * 0.97).r, texture2D(cogl_sampler1, uv + shift).g,
                      texture2D(cogl_sampler1, uv + shift * 1.03).b);
    cogl_color_out.rgb = mix(cogl_color_out.rgb, sharp, smoothstep(0.0, 1.0, slope));
}
`;

// The light comes from the top left, and leaves through the opposite side.
const shine = `
float facing = dot(normal, vec2(-0.6, -0.8));
float light = facing > 0.0 ? facing * facing : -0.6 * facing * facing * facing;
float line = 1.0 - smoothstep(0.5, 2.0, -distance);
color += light * lens_shine * (0.8 * line + 0.25 * slope * slope) * cogl_color_out.a;
`;

/** The same with a rim of thick glass. Its second texture is the backdrop without the blur. */
export const liquidCode = place + bend + look + shine + output;

/** The pixels behind a backdrop, kept between frames: a frame only brings the damaged ones. */
export type Capture = {
    framebuffer: Cogl.Offscreen;
    output: Cogl.Offscreen;
    /** How many pixels of the capture make one of `output`, along each side. */
    reduction: number;
    width: number;
    height: number;
    x: number;
    y: number;
    usedWidth: number;
    usedHeight: number;
    valid: boolean;
    /** The radius of the blur that `output` holds, 0 while it holds none, and the version of the backdrop it shows. */
    blurred: number;
    version: number;
    /** Paints the blur of the capture into `output`, for one size and one radius. */
    blur: {node: Clutter.PaintNode; width: number; height: number; radius: number} | null;
};

export type PixelRect = {x: number; y: number; width: number; height: number};
