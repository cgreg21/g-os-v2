import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {createDockFolderGrid, createDockFolderPane} from '../components/dock-folder-grid.ts';
import {createDockListRow} from '../components/dock-list-row.ts';
import {settleChildStyles} from '../../common/services/child-styles.ts';
import {shortDate} from '../models/file-dates.ts';
import {attachFolderItemHover} from './dock-folder-items.ts';
import {colorRunningDot, isAppRunning} from './running-dot.ts';

const HEADROOM = 240;

/** Lines go as far as those around them, so that their dates and sizes are in the same columns. */
function fillWidth(lines: Clutter.Actor): void {
    lines.x_expand = true;
    lines.x_align = Clutter.ActorAlign.FILL;
}

/** What every line of a list needs. */
interface ListContext {
    readonly menu: any;
    readonly folder: any;
    readonly screen: any;
    readonly options: Record<string, number>;
}

/** The list of a Dock folder: a line for each file, with its date and its size. The folders inside open in place. */
export function withDockFolderList(Base) {
    return class extends Base {
        _addFolderList(menu, folder, files, screen, options) {
            const lines = this._listLines({menu, folder, screen, options}, files, folder);
            lines.set_width(Math.min(options.width, screen.monitor.width - 96));
            this._addFolderPane(menu, createDockFolderPane(lines, screen.monitor.height - HEADROOM));
        }

        /** The lines of `files`, which are those of the folder `parent`. */
        _listLines(context: ListContext, files, parent) {
            const {options, folder} = context;
            // The applications of a folder are all shown: they are nowhere else.
            const shown = folder.open ? files : files.slice(0, options['max-files']);
            const folders = shown.some(file => file.isDirectory);
            const rows = shown.map(file => file.isDirectory
                ? this._createListFolder(context, file)
                : this._createListRow(context, file, {folders, open: () => this._openFolderItem(context.menu, file)}).row);
            if (shown.length < files.length) {
                const more = files.length - shown.length;
                rows.push(this._createListMessage(context, more === 1 ? '1 autre fichier…' : `${more} autres fichiers…`, folders, () => {
                    context.menu.close();
                    this._openFolder(parent);
                }));
            }
            return createDockFolderGrid(rows, 1, 0, 0);
        }

        _createListRow({menu, folder, screen, options}: ListContext, file, state: {folders: boolean; folder?: boolean; open: () => void}) {
            const details = file.app ? 3 : options.details;
            const line = createDockListRow({
                name: file.name, icon: file.icon ?? (file.isDirectory ? 'folder' : 'text-x-generic'),
                iconSize: options['icon-size'], textSize: options['text-size'], running: isAppRunning(file.app),
                date: details <= 1 ? shortDate(file.modified) : '',
                size: (details === 0 || details === 2) && !file.isDirectory && Number.isFinite(file.size) ? GLib.format_size(file.size) : '',
                ...state,
            });
            attachFolderItemHover(line.button, line.icon);
            colorRunningDot(line.dot, this._settings.get_string('dock-running-dot-color'));
            this._decorateFolderItem(line.button, line.icon, line.picture, file, folder, menu, screen);
            return line;
        }

        _createListMessage({options}: ListContext, name: string, folders: boolean, open: (() => void) | null = null) {
            return createDockListRow({name, textSize: options['text-size'], folders, open}).row;
        }

        /** A folder in the list: its files are read when it opens, and again each time. */
        _createListFolder(context: ListContext, file) {
            let request: Gio.Cancellable | null = null;
            const inside = Gio.File.new_for_uri(file.uri);
            const close = () => {
                request?.cancel();
                request = null;
            };
            const line = this._createListRow(context, file, {folders: true, folder: true, open: () => {
                close();
                if (line.opened.get()) {
                    line.opened.set(false);
                    line.children.get_child()?.destroy();
                    return;
                }
                const token = request = new Gio.Cancellable();
                const show = lines => {
                    if (request !== token || token.is_cancelled())
                        return;
                    fillWidth(lines);
                    settleChildStyles(lines);
                    line.children.set_child(lines);
                    line.opened.set(true);
                };
                this._readDockFolderContents(inside, token).then(
                    files => show(this._listFolderLines(context, this._sortDockFolderFiles(files, context.options['sort-order']), inside)),
                    () => show(this._createListMessage(context, 'Dossier indisponible', false)));
            }});
            line.row.connect('destroy', close);
            return line.row;
        }

        /** The lines under a folder: the first one opens it in Files, since a click on the folder itself unfolds it. */
        _listFolderLines(context: ListContext, files, inside: Gio.File) {
            const open = this._createListRow(context, {name: 'Ouvrir dans Fichiers', icon: 'folder-open-symbolic', uri: ''},
                {folders: files.some(file => file.isDirectory), open: () => {
                    context.menu.close();
                    this._openFolder(inside);
                }}).row;
            const lines = files.length ? this._listLines(context, files, inside) : this._createListMessage(context, 'Dossier vide', false);
            fillWidth(lines);
            return createDockFolderGrid([open, lines], 1, 0, 0);
        }
    };
}
