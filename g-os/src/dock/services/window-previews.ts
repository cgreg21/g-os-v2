import St from 'gi://St';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope, clamp } from 'gnome-extension-framework/runtime';
import {createWindowPreviewList} from '../components/window-preview-list.ts';
import {settleChildStyles} from '../../common/services/child-styles.ts';
import {previewRow} from './window-preview-rows.ts';
import {createMenuAnchor, createScrollBox, createTaskScheduler} from 'gnome-extension-framework/ui';
import {anchorDockMenu} from './dock-menu-anchor.ts';
import {PointerGrab} from './pointer-grab.ts';

/** Time to go from a button to its preview, in ms. */
const LEAVE = 200;
/** From an item of a folder, the pointer may have to cross the other ones. */
const LEAVE_FOLDER = 500;

/** Where a preview opens. */
export interface PreviewPlace {
    /** The side of its arrow. */
    readonly side: number;
    /** The open folder that has the button; its preview goes over the whole folder, or beside the button. */
    readonly folder: St.Widget | null;
}

export class DockWindowPreview {
    [key: string]: any;
    constructor(button, screen, {uiGroup, place, getApps, onEscape,
        getWindows, getDelay, allowed, activate, timestamp, onOpen, onClose}) {
        Object.assign(this, {button, screen, uiGroup, place, getApps, onEscape,
            getWindows, getDelay, allowed, activate, timestamp, onOpen, onClose});
        this.tasks = createTaskScheduler();
        this.menu = null;
        this.list = null;
        this.windowCleanup = new ResourceScope();
        this.ignoredWindows = new WeakSet();
        this.disposed = false;
        button.connect('notify::hover', () => this.updateHover());
        button.connect('clicked', () => this.close());
        // Only the icons that GNOME makes have this signal.
        if (button.app)
            button.connect('menu-state-changed', (_button, open) => { if (open) this.close(); });
        button.connect('destroy', () => this.destroy());
    }

    get isOpen() { return Boolean(this.menu?.isOpen); }

    _pointerInside() {
        return this.menu?.actor.hover || this.list?.hovered();
    }

    updateHover() {
        this.tasks.cancel('show');
        if (this.disposed)
            return;
        if (!this.button.hover) {
            this._queueClose();
            return;
        }
        this.tasks.cancel('hide');
        if (!this.allowed()) {
            this.close();
            return;
        }
        if (this.isOpen)
            return;
        this.tasks.timeout('show', this.getDelay(), () => {
            if (this.button.hover && this.allowed())
                this.show();
        });
    }

    _queueClose() {
        this.tasks.cancel('hide');
        if (!this.isOpen || this._pointerInside())
            return;
        this.tasks.timeout('hide', this.place.folder ? LEAVE_FOLDER : LEAVE, () => {
            if (!this.button.hover && !this._pointerInside())
                this.close();
        });
    }

    _ensureMenu() {
        if (this.menu)
            return;
        this.menu = new PopupMenu.PopupMenu(this.button, 0.5, this.place.side);
        this.menuCleanup = new ResourceScope();
        if (!this.place.folder)
            anchorDockMenu(this.menu, this.screen, this.button, this.menuCleanup, {magnified: true});
        else if (this.place.side === St.Side.BOTTOM)
            this._anchorOverFolder(this.menu, this.place.folder);
        this.menu.actor.add_style_class_name('g-os-popup');
        this.menu.actor.add_style_class_name('g-os-window-previews');
        this.menu.actor.reactive = true;
        this.menu.actor.track_hover = true;
        this.uiGroup.add_child(this.menu.actor);
        this.menu.actor.hide();
        this.menu.actor.connect('notify::hover', () => {
            if (this.menu.actor.hover)
                this.tasks.cancel('hide');
            else
                this._queueClose();
        });
        this.menu.connect('open-state-changed', (_menu, open) => {
            if (!open) {
                this.grab?.release();
                this.grab = null;
                this._disconnectWindows();
                this.list = null;
                this.onClose();
            }
        });
        // The windows stay in the menu while it fades out.
        const menu = this.menu;
        menu.connect('menu-closed', () => menu.removeAll());
    }

    /**
     * Points the menu over the folder, in line with the button: the preview hides none of the other items.
     * The button stays the source of the menu, which disconnects itself from it when it is destroyed.
     */
    _anchorOverFolder(menu, folder) {
        const anchor = createMenuAnchor();
        this.uiGroup.add_child(anchor);
        this.menuCleanup.add(() => anchor.destroy());
        const [x] = this.button.get_transformed_position();
        const [width] = this.button.get_transformed_size();
        const [, y] = folder.get_transformed_position();
        const [, left, top] = this.uiGroup.transform_stage_point(x, y);
        anchor.set_position(left, top);
        anchor.set_size(width, 1);
        const open = menu.open.bind(menu);
        menu.open = (...args) => {
            const result = open(...args);
            menu._boxPointer.setPosition(anchor, menu._arrowAlignment);
            return result;
        };
    }

    _disconnectWindows() {
        this.windowCleanup.dispose();
        this.windowCleanup = new ResourceScope();
    }

    _render() {
        this._disconnectWindows();
        this.menu.removeAll();
        this.list = null;
        const windows = this.getWindows().filter(window => !this.ignoredWindows.has(window));
        if (!windows.length)
            return false;
        const horizontal = this.screen.position === 0;
        const availableWidth = Math.max(120, this.screen.monitor.width - 56);
        const width = Math.min(220, availableWidth);
        const height = clamp(this.screen.monitor.height - 150, 60, 140);
        const rows = windows.map((window, id) => previewRow(id, window, width, height));
        this.list = createWindowPreviewList({
            rows, horizontal, width, height,
            onHover: () => {
                if (this._pointerInside())
                    this.tasks.cancel('hide');
                else
                    this._queueClose();
            },
            onCloseWindow: window => window.delete(this.timestamp()),
            onActivate: window => {
                this.close();
                if (!this.ignoredWindows.has(window))
                    this.activate(window);
            },
        });
        for (const window of windows) {
            if (typeof window.connect === 'function') {
                for (const signal of ['notify::title', 'size-changed'])
                    this.windowCleanup.connect(window, signal, () => this.refresh());
                this.windowCleanup.connect(window, 'unmanaged', () => {
                    this.ignoredWindows.add(window);
                    this.refresh();
                });
            }
        }
        for (const app of this.getApps())
            this.windowCleanup.connect(app, 'windows-changed', () => this.refresh());
        // No scrollbar unless the windows overflow the popup; then it floats over the thumbnails.
        const gap = 12;
        const contentWidth = windows.length * width + (windows.length - 1) * gap;
        const overflows = horizontal && contentWidth > availableWidth;
        const scroll = createScrollBox(this.list.actor, {hPolicy: overflows ? 1 : 2, vPolicy: horizontal ? 2 : 1, overlay: true,
            style: `max-height: ${Math.max(height + 36, Math.min(480, this.screen.monitor.height - 80))}px;`});
        scroll.width = horizontal ? Math.min(availableWidth, contentWidth) : width;
        const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        item.add_child(scroll);
        this.menu.addMenuItem(item);
        return true;
    }

    show() {
        if (this.disposed || !this.allowed() || !this.getWindows().length)
            return;
        // A menu still closing keeps its last position and size: reopening it starts from there and jumps.
        // A closed menu is rebuilt, so its anchor and position are computed afresh.
        if (this.menu && !this.menu.isOpen)
            this._retireMenu();
        this._ensureMenu();
        if (this._render()) {
            this.onOpen();
            settleChildStyles(this.menu.actor);
            this.menu.open();
            if (this.place.folder)
                this.grab = new PointerGrab(this.menu.actor, () => this.onEscape());
        }
    }

    _retireMenu() {
        this.menuCleanup?.dispose();
        this.menuCleanup = null;
        this.menu?.destroy();
        this.menu = null;
    }

    refresh() {
        if (!this.isOpen || this.disposed)
            return;
        if (!this.allowed() || !this._render())
            this.close();
    }

    close() {
        this.tasks.cancelAll();
        if (this.menu?.isOpen)
            this.menu.close();
    }

    destroy() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.close();
        this.tasks.destroy();
        this._disconnectWindows();
        this.menuCleanup?.dispose();
        if (this.menu) {
            this.menu.destroy();
        }
        this.menu = null;
        this.list = null;
    }
}