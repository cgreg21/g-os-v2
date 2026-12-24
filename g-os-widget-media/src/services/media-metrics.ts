/** Around the content, the same on the four sides, above the controls, and on both sides of a control: see widget.css. */
import { clamp } from 'gnome-extension-framework/runtime';

const PADDING = 12;
const CONTROLS_GAP = 10;
const CONTROL_MARGIN = 4;
/** In a menu, and on a card, which has room for more. */
const COVER_MAX = 88;
const CARD_COVER_MAX = 240;

/** Sizes of the cover, the controls and their icons on a card of this width and height. */
export function mediaViewMetrics({width, height, constrainedHeight}: {width: number; height: number; constrainedHeight: boolean}) {
    const innerWidth = Math.max(1, width - PADDING * 2);
    const control = clamp(Math.floor(innerWidth / 4) - CONTROL_MARGIN * 2, 18, 36);
    const maxHeight = constrainedHeight && height > 0 ? Math.max(24, height - PADDING * 2 - control - CONTROLS_GAP) : COVER_MAX;
    const cover = Math.max(24, Math.min(constrainedHeight ? CARD_COVER_MAX : COVER_MAX, Math.floor(innerWidth * 0.45), maxHeight));
    return {cover, control, controlIcon: clamp(control - 10, 12, 20),
        showArtist: !constrainedHeight || height <= 0 || height >= 80,
        showIdentity: innerWidth >= 180 && (!constrainedHeight || height <= 0 || height >= 130)};
}
