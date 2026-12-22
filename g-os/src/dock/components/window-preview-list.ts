import type St from 'gi://St';
import {Component, input, viewChildren} from 'gnome-extension-framework/runtime';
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
    /** The pointer entered or left a button. */
    readonly onHover = input<() => void>(() => {});
    private readonly buttons = viewChildren<St.Button>('button');

    hovered(): boolean {
        return this.buttons().some(button => button.hover);
    }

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
    'onActivate' | 'onCloseWindow' | 'onHover'>>): {actor: St.BoxLayout; hovered(): boolean} {
    const view = mountShellView(WindowPreviewList, inputs as Record<string, unknown>);
    return {actor: view.view.node as St.BoxLayout, hovered: () => view.instance.hovered()};
}
