import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {errorMessage} from 'gnome-extension-framework/runtime';
import {fillDownloadRow} from '../components/download-row.ts';
import {isPartialDownloadName} from './smart-stacks.ts';


export function withDockDownloads(Base) {
    return class extends Base {
        _attachDownloadsMenu(screen, button, path) {
            const folder = Gio.File.new_for_path(path);
            let request: any = null;
            let disposed = false;
            let loading = false;
            let populated = false;
            let dirty = false;
            let refreshSource = 0;
            let monitor: any = null;
            let monitorSignal = 0;
            const items = new Map();
            const queueRefresh = () => {
                if (disposed || !menu.isOpen)
                    return;
                dirty = true;
                if (!refreshSource) {
                    refreshSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
                        refreshSource = 0;
                        load();
                        return GLib.SOURCE_REMOVE;
                    });
                }
            };
            const stop = () => {
                request?.cancel();
                request = null;
                loading = false;
                populated = false;
                dirty = false;
                if (refreshSource)
                    GLib.source_remove(refreshSource);
                refreshSource = 0;
                if (monitor) {
                    monitor.disconnect(monitorSignal);
                    monitor.cancel();
                }
                monitor = null;
                items.clear();
            };
            const reset = message => {
                menu.removeAll();
                items.clear();
                items.set('folder', this._addOpenFolderAction(menu, folder));
                items.set('refresh', menu.addAction('Actualiser', () => load()));
                menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Fichiers récents'));
                if (message)
                    menu.addMenuItem(new PopupMenu.PopupMenuItem(message, {reactive: false, can_focus: false}));
            };
            const render = (files, message) => {
                const focused = global.stage.get_key_focus();
                let selected: any = null;
                if (focused) {
                    for (const [key, item] of items) {
                        if (item === focused || item.contains(focused)) {
                            selected = key;
                            break;
                        }
                    }
                }
                reset(message);
                for (const file of files)
                    items.set(file.uri, this._addDownloadItem(menu, file));
                if (selected)
                    (items.get(selected) ?? items.get('folder')).grab_key_focus();
            };
            const load = async () => {
                if (disposed || !menu.isOpen)
                    return;
                if (loading) {
                    dirty = true;
                    return;
                }
                loading = true;
                dirty = false;
                request?.cancel();
                const token = new Gio.Cancellable();
                request = token;
                if (!populated)
                    reset('Chargement...');
                try {
                    const files = await this._readRecentDownloads(folder, token);
                    if (disposed || request !== token || !menu.isOpen)
                        return;
                    render(files, files.length === 0 ? 'Aucun fichier' : null);
                    populated = true;
                } catch {
                    if (!disposed && request === token && !token.is_cancelled()) {
                        render([], 'Dossier indisponible');
                        populated = true;
                    }
                } finally {
                    if (request === token) {
                        loading = false;
                        if (dirty)
                            queueRefresh();
                    }
                }
            };
            const menu = this._createShortcutMenu(screen, button, {
                onOpen: () => {
                    if (!monitor) {
                        try {
                            monitor = folder.monitor_directory(Gio.FileMonitorFlags.NONE, null);
                            monitorSignal = monitor.connect('changed', queueRefresh);
                        } catch {
                            monitor = null;
                        }
                    }
                    load();
                },
                onClose: stop,
                onDestroy: () => {
                    disposed = true;
                    stop();
                },
            });
            button.downloadsMenu = menu;
        }

        _isPartialDownload(file) {
            return isPartialDownloadName(file.basename ?? file.name);
        }

        _addDownloadItem(menu, file) {
            const item = new PopupMenu.PopupBaseMenuItem({can_focus: true}) as
                PopupMenu.PopupBaseMenuItem & {label: St.Label};
            const partial = this._isPartialDownload(file);
            const description = file.contentType ? Gio.content_type_get_description(file.contentType) : '';
            const date = Number.isFinite(file.modified) && file.modified > 0
                ? GLib.DateTime.new_from_unix_local(file.modified)?.format('%x %H:%M') : '';
            const details = [partial ? 'Fichier partiel possible' : '', description, date].filter(Boolean).join(' - ');
            item.label = fillDownloadRow(item, {name: file.name, details, gicon: file.icon ?? null, partial});
            item.accessible_name = details ? `${file.name}, ${details}` : file.name;
            item.connect('activate', (actor, event) => {
                const modifiers = (event ?? Clutter.get_current_event())?.get_state() ?? 0;
                if (partial || (modifiers & Clutter.ModifierType.CONTROL_MASK))
                    this._showFileInFolder(file.uri);
                else
                    this._openLocation(file.uri);
            });
            const keys = new Clutter.KeyController();
            keys.connect('key-press', () => {
                const [, key] = keys.get_key();
                const modifiers = Clutter.get_current_event()?.get_state() ?? 0;
                if ((key === Clutter.KEY_Return || key === Clutter.KEY_KP_Enter) &&
                    (modifiers & Clutter.ModifierType.CONTROL_MASK)) {
                    menu.close();
                    this._showFileInFolder(file.uri);
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            });
            item.add_action(keys);
            menu.addMenuItem(item);
            return item;
        }

        _showFileInFolder(uri) {
            Gio.DBus.session.call('org.freedesktop.FileManager1', '/org/freedesktop/FileManager1',
                'org.freedesktop.FileManager1', 'ShowItems',
                new GLib.Variant('(ass)', [[uri], '']), null, Gio.DBusCallFlags.NONE, 5000, null,
                (connection, result) => {
                    try {
                        connection!.call_finish(result);
                    } catch (error) {
                        const parent = Gio.File.new_for_uri(uri).get_parent();
                        if (parent)
                            this._openLocation(parent.get_uri());
                        else
                            Main.notifyError('Impossible d’afficher le fichier dans son dossier', errorMessage(error));
                    }
                });
        }

        async _readRecentDownloads(folder, cancellable) {
            const enumerator = await new Promise<Gio.FileEnumerator>((resolve, reject) => {
                folder.enumerate_children_async(
                    'standard::name,standard::display-name,standard::type,standard::is-hidden,' +
                        'standard::symbolic-icon,standard::fast-content-type,time::modified',
                    Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, cancellable,
                    (source, result) => {
                        try { resolve(source.enumerate_children_finish(result)); } catch (error) { reject(error); }
                    });
            });
            let recent: any[] = [];
            try {
                while (true) {
                    const batch = await new Promise<Gio.FileInfo[]>((resolve, reject) => {
                        enumerator.next_files_async(100, GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                            try { resolve(source!.next_files_finish(result)); } catch (error) { reject(error); }
                        });
                    });
                    if (batch.length === 0)
                        break;
                    for (const info of batch) {
                        if (!info.get_is_hidden() && info.get_file_type() === Gio.FileType.REGULAR) {
                            recent.push({
                                name: info.get_display_name(),
                                basename: info.get_name(),
                                uri: folder.get_child(info.get_name()).get_uri(),
                                modified: info.get_attribute_uint64('time::modified'),
                                icon: info.get_symbolic_icon(),
                                contentType: info.get_attribute_string('standard::fast-content-type'),
                            });
                        }
                    }
                    recent.sort((first, second) => second.modified - first.modified || first.name.localeCompare(second.name));
                    recent = recent.slice(0, 12);
                }
                return recent;
            } finally {
                await new Promise<boolean>((resolve, reject) => {
                    enumerator.close_async(GLib.PRIORITY_DEFAULT, null, (source, result) => {
                        try { resolve(source!.close_finish(result)); } catch (error) { reject(error); }
                    });
                });
            }
        }

    };
}
