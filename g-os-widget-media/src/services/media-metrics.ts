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
