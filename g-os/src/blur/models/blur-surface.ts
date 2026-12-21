/**
 * Corner radii in logical pixels, as the theme declares them: top-left, top-right, bottom-left, bottom-right.
 * The blur shader works in the same logical units as the actor, so these values are never scaled.
 */
export type BlurCorners = [number, number, number, number];

export interface BlurSurfaceRequest {
    /** The feature wants a blur on this surface (its setting and its state allow it). */
    enabled: boolean;
    /** The surface paints a visible fill: a transparent fill has nothing for the blur to sit behind. */
    fillVisible: boolean;
    /** Blur radius in logical pixels. */
    blurRadius: number;
    corners: BlurCorners;
}

export interface BlurSurfacePlan {
    enabled: boolean;
    blurRadius: number;
    corners: BlurCorners;
}

/** Upper bounds that keep a bad value from a setting or a theme from producing an unbounded shader loop. */
export const MAX_BLUR_RADIUS = 200;
export const MAX_CORNER_RADIUS = 200;

const clampLength = (value: number, max: number): number =>
    Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;

/**
 * A fill lets a blur show through when its alpha (0 to 255) is neither zero nor full. A fully transparent fill
 * has nothing to blur behind; an opaque one hides the blur.
 */
export function isTranslucentAlpha(alpha: number): boolean {
    return Number.isFinite(alpha) && alpha > 0 && alpha < 255;
}

/**
 * What a blur surface must look like for this request. Pure: the caller reads the theme and the settings, and
 * applies the result to the actor.
 */
export function planBlurSurface(request: BlurSurfaceRequest): BlurSurfacePlan {
    return {
        enabled: request.enabled && request.fillVisible,
        blurRadius: clampLength(request.blurRadius, MAX_BLUR_RADIUS),
        corners: request.corners.map(corner => clampLength(corner, MAX_CORNER_RADIUS)) as BlurCorners,
    };
}
