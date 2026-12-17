import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';
import type {PreviewRow} from '../services/window-preview-rows.ts';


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


/** Mounts the list; destroying its actor destroys the component. */
export function createWindowPreviewList(inputs: InputProps<Pick<WindowPreviewList, 'rows' | 'horizontal' | 'width' | 'height' |
    'onActivate' | 'onCloseWindow'>>): St.BoxLayout {
    const view = mountShellView(WindowPreviewList, inputs as Record<string, unknown>);
    const node = view.view.node as St.BoxLayout;
    return node;
}
