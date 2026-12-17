import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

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
    previewRef: (button: St.Button) => void;
    closeRef: (button: St.Button) => void;
    viewportRef: (viewport: St.Widget) => void;
    cloneRef: (clone: Clutter.Clone) => void;
}

/** The live thumbnails of an application's windows, each with its title and a close button. */
@Component({selector: 'g-os-window-preview-list', templateUrl: './window-preview-list.gtpl'})
export class WindowPreviewList {
    readonly rows = input<PreviewRow[]>([]);
    readonly horizontal = input(true);
    readonly width = input(220);
    readonly height = input(140);
    readonly onActivate = input<(window: any) => void>(() => {});
    readonly onCloseWindow = input<(window: any) => void>(() => {});

    readonly refs = {
        title: (title: St.Label) => { title.clutter_text.ellipsize = Pango.EllipsizeMode.END; },
    };

    titleStyle(): string {
        return `max-width: ${Math.max(60, this.width() - 36)}px;`;
    }

    activate(window: any): void {
        this.onActivate()(window);
    }

    closeWindow(window: any): void {
        this.onCloseWindow()(window);
    }
}

/** A row for `window`, whose thumbnail is a clone of the window scaled into `width` × `height`. */
export function previewRow(id: number, window: any, width: number, height: number): PreviewRow {
    const source = window.get_compositor_private?.();
    const frame = window.get_frame_rect?.();
    const [sourceWidth, sourceHeight] = source?.get_size?.() ?? [frame?.width ?? 0, frame?.height ?? 0];
    const hasSource = Boolean(source) && sourceWidth > 0 && sourceHeight > 0;
    const scale = hasSource ? Math.min(width / sourceWidth, height / sourceHeight) : 1;
    const row: PreviewRow = {
        id, window, title: window.get_title?.() || 'Fenêtre', name: window.get_title?.() || 'la fenêtre',
        preview: null, close: null, viewport: null, clone: null, source: source ?? null, hasSource,
        cloneWidth: sourceWidth, cloneHeight: sourceHeight, scale,
        cloneX: Math.round((width - sourceWidth * scale) / 2), cloneY: Math.round((height - sourceHeight * scale) / 2),
        previewRef: button => { row.preview = button; },
        closeRef: button => { row.close = button; },
        viewportRef: viewport => { row.viewport = viewport; },
        cloneRef: clone => { row.clone = clone; },
    };
    return row;
}

/** Mounts the list; destroying its actor destroys the component. */
export function createWindowPreviewList(inputs: InputProps<Pick<WindowPreviewList, 'rows' | 'horizontal' | 'width' | 'height' |
    'onActivate' | 'onCloseWindow'>>): St.BoxLayout {
    const view = mountShellView(WindowPreviewList, inputs as Record<string, unknown>);
    const node = view.view.node as St.BoxLayout;
    return node;
}
