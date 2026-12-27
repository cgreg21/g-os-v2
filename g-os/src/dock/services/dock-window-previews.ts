import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {conceal} from 'gnome-extension-framework/ui';
import {DockWindowPreview, type PreviewPlace} from './window-previews.ts';

/** The previews of the open windows: over an application or a folder of the Dock, and over an application of an open folder. */
export function withDockWindowPreviews(Base) {
    return class extends Base {
        /** Previews the windows of the applications of a Dock button, while no menu of the Dock is open. */
        _attachWindowPreview(screen, button, getApps) {
            this._createWindowPreview(screen, button, getApps, {side: screen.popupSide, folder: null},
                () => !button._menu?.isOpen && !(screen.shortcutMenus ?? []).some(menu => menu.isOpen));
        }

        /** Previews the windows of an application of a folder, while the folder is open: over a grid, beside a row of a pile. */
        _attachFolderItemPreview(screen, item, app, menu, beside: boolean) {
            this._createWindowPreview(screen, item, () => [app], {side: beside ? St.Side.LEFT : St.Side.BOTTOM, folder: menu.actor},
                () => menu.isOpen, () => menu.close());
        }

        _createWindowPreview(screen, button, getApps, place: PreviewPlace, allowed: () => boolean, closeFolder = () => {}) {
            if (!this._settings.get_boolean('dock-window-previews'))
                return;
            const preview = button.windowPreview = new DockWindowPreview(button, screen, {
                uiGroup: Main.uiGroup, place, getApps, onEscape: closeFolder,
                getWindows: () => getApps().flatMap(app => this._windowsForDock(app)),
                getDelay: () => this._settings.get_int('dock-window-preview-delay'),
                allowed: () => !screen.disposed && !screen.monitor.inFullscreen && !screen.reorder &&
                    screen.dockContainer.visible !== false && !Main.overview.visible && Main.sessionMode?.currentMode !== 'unlock-dialog' && allowed(),
                activate: window => {
                    closeFolder();
                    Main.activateWindow(window);
                },
                timestamp: () => global.get_current_time(),
                onOpen: () => {
                    for (const other of this._screens)
                        this._closeWindowPreviews(other, preview);
                    conceal(screen.tooltip);
                    this._revealDock(screen);
                },
                onClose: () => { if (!screen.disposed) this._queueDockHide(screen); },
            });
            screen.windowPreviews.add(preview);
            const overviewSignal = Main.overview.connect('showing', () => preview.close());
            button.connect('destroy', () => {
                screen.windowPreviews.delete(preview);
                Main.overview.disconnect(overviewSignal);
            });
        }

        _closeWindowPreviews(screen, except: DockWindowPreview | null = null) {
            for (const preview of screen.windowPreviews) {
                if (preview !== except)
                    preview.close();
            }
        }

        _windowPreviewOpen(screen): boolean {
            return [...screen.windowPreviews].some(preview => preview.isOpen);
        }
    };
}
