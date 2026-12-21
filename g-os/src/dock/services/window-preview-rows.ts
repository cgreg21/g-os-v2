import type Clutter from 'gi://Clutter';
import type St from 'gi://St';

/** One window of the list; the component fills in its actors (`preview`, `close`, `viewport`, `clone`). */
export interface PreviewRow {
    id: number;
    window: any;
    title: string;
    name: string;
    preview: St.Button | null;
    close: St.Button | null;
    viewport: St.Widget | null;
    clone: Clutter.Clone | null;
    /** The window's surface, copied by the clone; absent when the window has nothing to clone yet. */
    source: Clutter.Actor | null;
    /** False when the window has nothing to clone yet: an icon stands in for it. */
    hasSource: boolean;
    /** The clone's size (the window's), its scale into the thumbnail and its position in it. */
    cloneWidth: number;
    cloneHeight: number;
    scale: number;
    cloneX: number;
    cloneY: number;
    /** The thumbnail's height: the window's ratio at the thumbnail's width, at most `height`. */
    viewportHeight: number;
    previewRef: (button: St.Button) => void;
    closeRef: (button: St.Button) => void;
    viewportRef: (viewport: St.Widget) => void;
    cloneRef: (clone: Clutter.Clone) => void;
}

/** A row for `window`, whose thumbnail is a clone of the window scaled into `width` × `height`. */
export function previewRow(id: number, window: any, width: number, height: number): PreviewRow {
    const source = window.get_compositor_private?.();
    const frame = window.get_frame_rect?.();
    const [sourceWidth, sourceHeight] = source?.get_size?.() ?? [frame?.width ?? 0, frame?.height ?? 0];
    const hasSource = Boolean(source) && sourceWidth > 0 && sourceHeight > 0;
    // The thumbnail takes the full width; its height follows the window's ratio, and a very tall window is cut at `height`.
    const scale = hasSource ? width / sourceWidth : 1;
    const row: PreviewRow = {
        id, window, title: window.get_title?.() || 'Fenêtre', name: window.get_title?.() || 'la fenêtre',
        preview: null, close: null, viewport: null, clone: null, source: source ?? null, hasSource,
        cloneWidth: sourceWidth, cloneHeight: sourceHeight, scale, cloneX: 0, cloneY: 0,
        viewportHeight: hasSource ? Math.min(height, Math.round(sourceHeight * scale)) : height,
        previewRef: button => { row.preview = button; },
        closeRef: button => { row.close = button; },
        viewportRef: viewport => { row.viewport = viewport; },
        cloneRef: clone => { row.clone = clone; },
    };
    return row;
}
