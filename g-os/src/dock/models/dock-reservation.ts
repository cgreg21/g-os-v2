/**
 * Space between the Dock background and the windows: none while the Dock slides to its edge for maximized windows
 * (`slideForMaximized`), otherwise the edge margin plus the window margin. Same rule as the top bar's reservation.
 */
export function dockGap(slideForMaximized: boolean, edgeMargin: number, windowMargin: number): number {
    return slideForMaximized ? 0 : edgeMargin + windowMargin;
}

/**
 * Strip of the monitor the Dock reserves for the work area, as the top bar does: the Dock's surface, plus its gap,
 * along its edge, and the full length of the monitor across it. Bottom for position 0, left for 1, right for 2.
 */
export function dockReservation(
    monitor: {x: number; y: number; width: number; height: number},
    position: number,
    surface: {width: number; height: number},
    gap: number,
): {x: number; y: number; width: number; height: number} {
    if (position === 0) {
        const height = surface.height + gap;
        return {x: monitor.x, y: monitor.y + monitor.height - height, width: monitor.width, height};
    }
    const width = surface.width + gap;
    return {
        x: position === 1 ? monitor.x : monitor.x + monitor.width - width,
        y: monitor.y,
        width,
        height: monitor.height,
    };
}
