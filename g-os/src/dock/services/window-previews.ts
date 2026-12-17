import GLib from 'gi://GLib';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';
import {createWindowPreviewList} from '../components/window-preview-list.ts';
import {previewRow} from './window-preview-rows.ts';
import {createScrollBox} from 'gnome-extension-framework/ui';

export class DockWindowPreview {
    [key: string]: any;
    constructor(button, screen, { uiGroup,
        getWindows, getDelay, allowed, activate, timestamp, onOpen, onClose}) {
        Object.assign(this, {button, screen, uiGroup,
            getWindows, getDelay, allowed, activate, timestamp, onOpen, onClose});
        this.showSource = 0;
        this.hideSource = 0;
        this.menu = null;
        this.rows = [];
        this.windowCleanup = new ResourceScope();
        this.ignoredWindows = new WeakSet();
        this.disposed = false;
        button.connect('notify::hover', () => this.updateHover());
        button.connect('clicked', () => this.close());
        button.connect('menu-state-changed', (_button, open) => { if (open) this.close(); });
        button.connect('destroy', () => this.destroy());
    }

    get isOpen() { return Boolean(this.menu?.isOpen); }

    _pointerInside() {
        return this.menu?.actor.hover || this.rows.some(row => row.preview?.hover || row.close?.hover);
    }

    _cancelSource(name) {
        if (this[name])
            GLib.source_remove(this[name]);
        this[name] = 0;
    }

    updateHover() {
        this._cancelSource('showSource');
        if (this.disposed)
            return;
        if (!this.button.hover) {
            this._queueClose();
            return;
        }
        this._cancelSource('hideSource');
        if (!this.allowed()) {
            this.close();
            return;
        }
        if (this.isOpen)
            return;
        this.showSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, this.getDelay(), () => {
            this.showSource = 0;
            if (!this.disposed && this.button.hover && this.allowed())
                this.show();
            return GLib.SOURCE_REMOVE;
        });
    }

    _queueClose() {
        this._cancelSource('hideSource');
        if (!this.isOpen || this._pointerInside())
            return;
        this.hideSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 200, () => {
            this.hideSource = 0;
            if (!this.button.hover && !this._pointerInside())
                this.close();
            return GLib.SOURCE_REMOVE;
        });
    }

    _ensureMenu() {
        if (this.menu)
            return;
        this.menu = new PopupMenu.PopupMenu(this.button, 0.5, this.screen.popupSide);
        this.menu.actor.add_style_class_name('g-os-popup');
        this.menu.actor.add_style_class_name('g-os-window-previews');
        this.menu.actor.reactive = true;
        this.menu.actor.track_hover = true;
        this.uiGroup.add_child(this.menu.actor);
        this.menu.actor.hide();
        this.menu.actor.connect('notify::hover', () => {
            if (this.menu.actor.hover)
                this._cancelSource('hideSource');
            else
                this._queueClose();
        });
        this.menu.connect('open-state-changed', (_menu, open) => {
            if (!open) {
                this._disconnectWindows();
                this.menu.removeAll();
                this.rows = [];
                this.onClose();
            }
        });
    }

    _disconnectWindows() {
        this.windowCleanup.dispose();
        this.windowCleanup = new ResourceScope();
    }

    _render() {
        this._disconnectWindows();
        this.menu.removeAll();
        this.rows = [];
        const windows = this.getWindows().filter(window => !this.ignoredWindows.has(window));
        if (!windows.length)
            return false;
        const horizontal = this.screen.position === 0;
        const availableWidth = Math.max(120, this.screen.monitor.width - 56);
        const width = Math.min(220, availableWidth);
        const height = Math.min(140, Math.max(60, this.screen.monitor.height - 150));
        const rows = windows.map((window, id) => previewRow(id, window, width, height));
        const box = createWindowPreviewList({
            rows, horizontal, width, height,
            onCloseWindow: window => window.delete(this.timestamp()),
            onActivate: window => {
                this.close();
                if (!this.ignoredWindows.has(window))
                    this.activate(window);
            },
        });
        for (const row of rows) {
            this.rows.push(row);
            for (const target of [row.preview, row.close]) {
                target?.connect('notify::hover', () => {
                    if (this._pointerInside())
                        this._cancelSource('hideSource');
                    else
                        this._queueClose();
                });
            }
        }
        for (const window of windows) {
            if (typeof window.connect === 'function') {
                for (const signal of ['notify::title', 'size-changed'])
                    this.windowCleanup.add(disconnect(window, window.connect(signal, () => this.refresh())));
                this.windowCleanup.add(disconnect(window, window.connect('unmanaged', () => {
                    this.ignoredWindows.add(window);
                    this.refresh();
                })));
            }
        }
        if (typeof this.button.app?.connect === 'function')
            this.windowCleanup.add(disconnect(this.button.app, this.button.app.connect('windows-changed', () => this.refresh())));
        const scroll = createScrollBox(box, {hPolicy: horizontal ? 1 : 2, vPolicy: horizontal ? 2 : 1,
            style: `max-height: ${Math.max(height + 36, Math.min(480, this.screen.monitor.height - 80))}px;`});
        scroll.width = horizontal ? Math.min(availableWidth, windows.length * (width + 12)) : width;
        const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        item.add_child(scroll);
        this.menu.addMenuItem(item);
        return true;
    }

    show() {
        if (this.disposed || !this.allowed() || !this.getWindows().length)
            return;
        this._ensureMenu();
        if (this._render()) {
            this.onOpen();
            this.menu.open(0);
        }
    }

    refresh() {
        if (!this.isOpen || this.disposed)
            return;
        if (!this.allowed() || !this._render())
            this.close();
    }

    close() {
        this._cancelSource('showSource');
        this._cancelSource('hideSource');
        if (this.menu?.isOpen)
            this.menu.close(0);
    }

    destroy() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.close();
        this._disconnectWindows();
        if (this.menu) {
            this.menu.destroy();
        }
        this.menu = null;
        this.rows = [];
    }
}