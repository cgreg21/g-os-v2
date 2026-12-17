import {isValidRectangle, type Rectangle} from 'gnome-extension-framework/runtime';

const TOLERANCE = 1;

/**
 * Tells whether a window is enlarged against the dock edge of the work area:
 * it reaches that edge and fills the work area in at least one direction, as
 * maximized and edge-tiled windows do. A floating window merely moved next to
 * the dock does not count.
 *
 * @param position Dock position as stored in settings: 0 bottom, 1 left, 2 right.
 */
export function windowPressesDockEdge(frame: Rectangle, workArea: Rectangle, position: number): boolean {
    if (!isValidRectangle(frame) || !isValidRectangle(workArea))
        return false;
    if (frame.width < workArea.width - TOLERANCE && frame.height < workArea.height - TOLERANCE)
        return false;
    if (position === 1)
        return frame.x <= workArea.x + TOLERANCE;
    if (position === 2)
        return frame.x + frame.width >= workArea.x + workArea.width - TOLERANCE;
    return frame.y + frame.height >= workArea.y + workArea.height - TOLERANCE;
}
