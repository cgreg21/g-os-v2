import {customColorCss, parseCustomColor} from '../services/custom-color.ts';

/** The edge of the Dock and of the bar when no colour is chosen: a white hairline, as on macOS. */
const DEFAULT_COLOR = 'rgba(255, 255, 255, 0.14)';

/** The border of the Dock or of the bar; `color` is a stored colour, empty for the default one. */
export function edgeBorderStyle(shown: boolean, width: number, color: string): string {
    const custom = parseCustomColor(color);
    return shown ? `border: ${width}px solid ${custom ? customColorCss(custom) : DEFAULT_COLOR};` : 'border: none;';
}
