export const PANEL_BUTTON_DEFAULT_ITEM_SPACING = 6;
export const PANEL_BUTTON_CONTENT_SPACING = 4;
export const PANEL_BUTTON_TEXT_HORIZONTAL_PADDING = 1;

/**
 * Shared sizing for every interactive topbar item (the button itself is the `panel-button.gtpl` component).
 * The module has no GNOME import so its geometry can be tested without GNOME.
 */

export function calculatePanelButtonMetrics({
    panelHeight,
    panelVerticalPadding = 0,
    buttonPadding = 0,
    itemSpacing = PANEL_BUTTON_DEFAULT_ITEM_SPACING,
    contentSpacing = PANEL_BUTTON_CONTENT_SPACING,
    textScale = 100,
}) {
    const values = [panelHeight, panelVerticalPadding, buttonPadding, itemSpacing, contentSpacing, textScale];
    if (values.some(value => !Number.isFinite(value) || value < 0) || panelHeight <= 0 || textScale <= 0)
        throw new RangeError('Panel button dimensions must be finite non-negative values');

    const effectivePadding = Math.min(buttonPadding,
        Math.max(0, Math.floor((panelHeight - 2 * panelVerticalPadding - 1) / 2)));
    const contentHeight = Math.max(1, panelHeight - 2 * panelVerticalPadding - 2 * effectivePadding);
    return {
        contentHeight,
        // Symbolic icons contain transparent space inside their glyph bounds. Use a
        // larger actor box than the label font so the visible glyph has the same
        // optical side inset as text while the St.Button padding stays uniform.
        iconSize: Math.max(1, Math.floor(contentHeight * 0.9)),
        fontSize: Math.max(1, Math.floor(Math.max(1, Math.floor(contentHeight * 0.64)) * textScale / 100)),
        padding: effectivePadding,
        textHorizontalPadding: effectivePadding + PANEL_BUTTON_TEXT_HORIZONTAL_PADDING,
        itemSpacing,
        contentSpacing,
    };
}

/**
 * Keep long application names within their available topbar width while using
 * the shared button font size as the upper bound.
 */
export function calculatePanelLabelFontSize(fontSize, textLength, availableWidth) {
    if (![fontSize, textLength, availableWidth].every(Number.isFinite) ||
        fontSize <= 0 || textLength < 0 || availableWidth < 0)
        throw new RangeError('Panel label dimensions must be finite and non-negative');

    const estimatedWidth = textLength * fontSize * 0.56;
    const scale = estimatedWidth > 0 ? Math.min(1, availableWidth / estimatedWidth) : 1;
    return Math.max(1, Math.floor(fontSize * scale));
}

export function applyPanelButtonMetrics(button, metrics) {
    const horizontalPadding = button.panelLabel ? metrics.textHorizontalPadding : metrics.padding;
    const verticalPadding = Math.max(0, metrics.padding - (metrics.borderOverlap ?? 0));
    button.set_style(`padding: ${verticalPadding}px ${horizontalPadding}px; margin: 0; min-height: 0;`);
    button.panelContent?.set_style?.(`spacing: ${metrics.contentSpacing}px;`);
    button.panelIcon?.set_style?.(`icon-size: ${metrics.iconSize}px; margin: 0;`);
    // The label's own style is rewritten here, so it carries the text shadow of the bar too.
    button.panelLabel?.set_style?.(`font-size: ${metrics.fontSize}px; ${metrics.fontFamily ?? ''} padding: 0; margin: 0; ${metrics.textShadow ?? ''}`);
}
