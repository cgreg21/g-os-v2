/** Around the content, between the header and the controls, and on both sides of a control: see widget.css. */
const PADDING = 8;
const CONTROLS_GAP = 10;
const CONTROL_MARGIN = 4;
/** In a menu, and on a card, which has room for more. */
const COVER_MAX = 88;
const CARD_COVER_MAX = 160;

/** Sizes of the cover, the controls and their icons for a width, a height and a format. */
export function mediaViewMetrics({width, height, iconSize, compact, square, constrainedHeight}: {width: number; height: number;
    iconSize: number; compact: boolean; square: boolean; constrainedHeight: boolean}) {
    if (square)
        return {cover: Math.max(1, iconSize), control: 0, controlIcon: 0, showArtist: false, showIdentity: false};
    if (compact) {
        const size = Math.max(12, Math.min(32, iconSize - 4));
        const control = Math.max(12, Math.min(24, iconSize - 4));
        return {cover: size, control, controlIcon: Math.max(10, Math.min(16, control - 6)),
            showArtist: true, showIdentity: false};
    }
    const innerWidth = Math.max(1, width - PADDING * 2);
    const control = Math.max(20, Math.min(36, Math.floor(innerWidth / 4) - CONTROL_MARGIN * 2));
    const maxHeight = constrainedHeight && height > 0 ? Math.max(24, height - PADDING * 2 - control - CONTROLS_GAP) : COVER_MAX;
    const cover = Math.max(24, Math.min(constrainedHeight ? CARD_COVER_MAX : COVER_MAX, Math.floor(innerWidth * 0.35), maxHeight));
    return {cover, control, controlIcon: Math.max(12, Math.min(20, control - 10)),
        showArtist: !constrainedHeight || height <= 0 || height >= 80,
        showIdentity: innerWidth >= 180 && (!constrainedHeight || height <= 0 || height >= 130)};
}
