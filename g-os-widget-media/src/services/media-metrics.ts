/** Around the content, the same on the four sides, above the controls, and on both sides of a control: see widget.css. */
const PADDING = 12;
const CONTROLS_GAP = 10;
const CONTROL_MARGIN = 4;
/** In a menu, and on a card, which has room for more. */
const COVER_MAX = 88;
const CARD_COVER_MAX = 240;

/** Sizes of the cover, the controls and their icons on a card of this width and height. */
export function mediaViewMetrics({width, height, constrainedHeight}: {width: number; height: number; constrainedHeight: boolean}) {
    const innerWidth = Math.max(1, width - PADDING * 2);
    const control = Math.max(18, Math.min(36, Math.floor(innerWidth / 4) - CONTROL_MARGIN * 2));
    const maxHeight = constrainedHeight && height > 0 ? Math.max(24, height - PADDING * 2 - control - CONTROLS_GAP) : COVER_MAX;
    const cover = Math.max(24, Math.min(constrainedHeight ? CARD_COVER_MAX : COVER_MAX, Math.floor(innerWidth * 0.45), maxHeight));
    return {cover, control, controlIcon: Math.max(12, Math.min(20, control - 10)),
        showArtist: !constrainedHeight || height <= 0 || height >= 80,
        showIdentity: innerWidth >= 180 && (!constrainedHeight || height <= 0 || height >= 130)};
}

/** Around the cover, beside the track in the Dock. */
const DOCK_MARGIN = 4;
/** g-os draws a widget at this height at least, and shrinks it for a smaller Dock. */
const DOCK_HEIGHT = 40;
/** The length in widget.json, for this height, and what the margins of widget.css take from it. */
const DOCK_LENGTH = 3.5;
const DOCK_PADDING = 22;
const DOCK_CONTROL_MARGIN = 2;

/**
 * Sizes in the Dock, for the size of its icons and the number of controls: the cover fills the square format, whose card
 * has corners of 12 px.
 */
export function mediaDockSizes(iconSize: number, square: boolean, controls = 3) {
    const height = Math.max(DOCK_HEIGHT, iconSize);
    const cover = square ? height : height - DOCK_MARGIN * 2;
    const play = Math.round(cover * 0.6);
    const side = height * DOCK_LENGTH - cover - DOCK_PADDING;
    const control = Math.min(32, Math.round(cover * 0.64), Math.floor(side / controls) - DOCK_CONTROL_MARGIN * 2);
    return {cover, radius: square ? 12 : 8, empty: Math.round(cover / 2), play, playIcon: Math.round(play * 0.55),
        control, controlIcon: Math.round(control * 0.6)};
}
