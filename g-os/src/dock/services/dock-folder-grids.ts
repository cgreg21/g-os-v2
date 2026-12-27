import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {stackButtonContent} from '../components/button-stack.ts';
import {createDockFolderGrid, createDockFolderPane, createDockFolderScroll} from '../components/dock-folder-grid.ts';
import {createDockFolderItem} from '../components/dock-folder-item.ts';
import {createDockFolderSections} from '../components/dock-folder-sections.ts';
import {groupByDate} from '../models/file-dates.ts';
import {attachFolderItemHover, attachGridTooltip} from './dock-folder-items.ts';
import {FileThumbnails} from './file-thumbnails.ts';
import {addRunningDot, colorRunningDot, isAppRunning} from './running-dot.ts';

interface CellLook {
    readonly iconSize: number;
    /** Without one, the names have the size of the theme. */
    readonly textSize?: number;
    readonly showName?: boolean;
    readonly width: number;
    readonly height: number;
}

/** Left free around the menu of a folder, above and beside it. */
const HEADROOM = 240;
const SIDES = 96;

/** The views of a Dock folder made of cells: grid, gallery, and grid by date. */
export function withDockFolderGrids(Base) {
    return class extends Base {
        _addFolderGrid(menu, folder, files, screen, options) {
            const look = {
                iconSize: options['icon-size'],
                width: Math.max(72, options['icon-size'] + 20),
                height: Math.max(72, options['icon-size'] + options['text-size'] * 2 + 12),
            };
            this._addFolderCells(menu, folder, files, screen, look,
                {columns: options.columns, rows: options.rows, across: options['horizontal-spacing'], down: options['vertical-spacing']});
        }

        /** Large thumbnails of the files. */
        _addFolderGallery(menu, folder, files, screen, options) {
            const showName = options.names === 0;
            const size = options['icon-size'];
            this._thumbnails ??= new FileThumbnails();
            this._thumbnails.clear();
            this._addFolderCells(menu, folder, files, screen,
                {iconSize: size, textSize: options['text-size'], showName, width: size + 20, height: size + (showName ? options['text-size'] * 2 + 6 : 0) + 16},
                {columns: options.columns, rows: options.rows, across: options.spacing, down: options.spacing},
                (icon, file) => {
                    if (file.uri && !file.isDirectory)
                        this._thumbnails.show(icon, file.uri, size);
                });
        }

        _addFolderCells(menu, folder, files, screen, look: CellLook,
            {columns, rows, across, down}: {columns: number; rows: number; across: number; down: number},
            eachIcon: ((icon: St.Icon, file) => void) | null = null) {
            const rowHeight = look.height + down;
            const visibleRows = Math.max(1, Math.floor((screen.monitor.height - HEADROOM) / rowHeight));
            const shown = folder.open ? files : files.slice(0, columns * rows);
            const scrollHeight = shown.length > columns * visibleRows ? visibleRows * rowHeight : 0;
            const gridWidth = columns * look.width + Math.max(0, columns - 1) * across + 4;
            const availableWidth = Math.max(96, screen.monitor.width - SIDES);
            const scrollWidth = gridWidth > availableWidth ? availableWidth : 0;
            const cells = shown.map(file => this._createFolderCell(menu, folder, file, screen, look, eachIcon ?? undefined));
            const grid = createDockFolderGrid(cells, columns, down, across);
            const content = scrollHeight || scrollWidth ? createDockFolderScroll(grid, scrollWidth, scrollHeight) : grid;
            if (eachIcon)
                this._addFolderPane(menu, content);
            else
                this._addFolderContent(menu, content);
        }

        /** A grid for today, one for yesterday, and so on. */
        _addFolderDates(menu, folder, files, screen, options) {
            const look = {iconSize: options['icon-size'], textSize: options['text-size'],
                width: Math.max(72, options['icon-size'] + 28), height: options['icon-size'] + options['text-size'] * 2 + 12};
            const columns = Math.max(1, Math.min(options.columns, Math.floor((screen.monitor.width - SIDES) / (look.width + options.spacing))));
            const sections = groupByDate<any>(files.slice(0, options['max-files'])).map(({title, files}) => {
                const content = createDockFolderGrid(files.map(file => this._createFolderCell(menu, folder, file, screen, look)),
                    columns, options.spacing, options.spacing);
                content.x_expand = true;
                content.x_align = Clutter.ActorAlign.START;
                return {title, content};
            });
            this._addFolderPane(menu, createDockFolderPane(createDockFolderSections(sections, options['text-size']), screen.monitor.height - HEADROOM));
        }

        _createFolderCell(menu, folder, file, screen, {iconSize, textSize = 0, showName = true, width, height}: CellLook,
            eachIcon: (icon: St.Icon, file) => void = () => {}) {
            const {button, icon} = createDockFolderItem({file, iconSize, textSize, showName,
                onOpen: file => this._openFolderItem(menu, file)});
            attachFolderItemHover(button, icon);
            attachGridTooltip(button, screen, file.name);
            button.set_size(width, height);
            const {stack} = stackButtonContent(button);
            this._decorateFolderItem(button, icon, stack, file, folder, menu, screen);
            if (file.app) {
                const dot = addRunningDot(stack);
                dot.visible = isAppRunning(file.app);
                colorRunningDot(dot, this._settings.get_string('dock-running-dot-color'));
            }
            eachIcon(icon, file);
            return button;
        }

        /** Puts a view in the menu of its folder, with the colour of the menu: the one of an item without an action is dimmed. */
        _addFolderPane(menu, content: St.Widget) {
            const section = new PopupMenu.PopupMenuSection();
            section.box.add_style_class_name('g-os-dock-folder-pane');
            section.box.add_child(content);
            menu.addMenuItem(section);
        }

        /** Puts a grid in the menu of its folder. */
        _addFolderContent(menu, content: St.Widget) {
            const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
            item.add_child(content);
            menu.addMenuItem(item);
        }
    };
}
