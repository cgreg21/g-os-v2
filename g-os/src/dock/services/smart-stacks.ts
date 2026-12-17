import type GioAPI from 'gi://Gio';
import type GLibAPI from 'gi://GLib';

export type SmartStackKind = 'recent' | 'downloads';

export interface SmartStackEntry {
    name: string;
    uri: string;
    isDirectory: boolean;
    icon: GioAPI.Icon | null;
    size: number;
    modified: number;
}

export interface SmartStackResult {
    files: SmartStackEntry[];
    message: string;
}

interface RecentCandidate {
    uri: string;
    modified: number;
}

export const SMART_STACK_LIMIT = 120;
export const RECENT_HISTORY_MAX_BYTES = 4 * 1024 * 1024;
const FILE_ATTRIBUTES = 'standard::name,standard::display-name,standard::type,standard::is-hidden,' +
    'standard::icon,standard::size,time::modified,access::can-read';

export function isPartialDownloadName(name: string): boolean {
    return /\.(?:part|partial|crdownload)$/i.test(name);
}

function inPeriod(time: number, days: number, now: number): boolean {
    return Number.isFinite(time) && time >= now - days * 86400 && time <= now;
}

function newestFirst<T extends RecentCandidate>(entries: T[]): T[] {
    return entries.sort((first, second) => second.modified - first.modified || first.uri.localeCompare(second.uri));
}

export function recentCandidates(bookmarks: GLibAPI.BookmarkFile, days: number, now: number) {
    const candidates: RecentCandidate[] = [];
    let ignored = 0;
    for (const uri of bookmarks.get_uris()) {
        if (!uri.startsWith('file:///') && !uri.startsWith('file://localhost/'))
            continue;
        try {
            if (bookmarks.get_is_private(uri))
                continue;
            const modified = (bookmarks.get_visited_date_time(uri) ?? bookmarks.get_modified_date_time(uri))?.to_unix();
            if (inPeriod(modified, days, now))
                candidates.push({uri, modified});
        } catch {
            // Incomplete bookmark metadata must not expose an entry whose privacy is unknown.
            ignored++;
        }
    }
    return {candidates: newestFirst(candidates), ignored};
}

export class SmartStackReader {
    constructor(private readonly environment: {
        Gio: typeof GioAPI;
        GLib: typeof GLibAPI;
        privacy: GioAPI.Settings;
    }) {}

    source(kind: SmartStackKind): GioAPI.File | null {
        const {Gio, GLib} = this.environment;
        if (kind === 'recent')
            return Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_data_dir(), 'recently-used.xbel']));
        const path = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOWNLOAD);
        return path ? Gio.File.new_for_path(path) : null;
    }

    watchPrivacy(callback: () => void): () => void {
        const {privacy} = this.environment;
        const id = privacy.connect('changed::remember-recent-files', callback);
        return () => privacy.disconnect(id);
    }

    async read(kind: SmartStackKind, days: number, cancellable: GioAPI.Cancellable,
        now = Date.now() / 1000): Promise<SmartStackResult> {
        if (!Number.isInteger(days) || days < 1 || days > 365 || !Number.isFinite(now))
            throw new RangeError('Période des piles intelligentes invalide');
        if (kind === 'recent')
            return this.readRecent(days, now, cancellable);
        if (kind === 'downloads')
            return this.readDownloads(days, now, cancellable);
        throw new Error('Type de pile intelligente inconnu');
    }

    private fileInfo(file: GioAPI.File, cancellable: GioAPI.Cancellable): Promise<GioAPI.FileInfo> {
        const {Gio, GLib} = this.environment;
        return new Promise((resolve, reject) => file.query_info_async(FILE_ATTRIBUTES,
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                try { resolve(source!.query_info_finish(result)); } catch (error) { reject(error); }
            }));
    }

    private entry(file: GioAPI.File, info: GioAPI.FileInfo, modified: number): SmartStackEntry | null {
        const {Gio} = this.environment;
        if (info.get_file_type() !== Gio.FileType.REGULAR || info.get_is_hidden() ||
            (info.has_attribute('access::can-read') && !info.get_attribute_boolean('access::can-read')) ||
            file.get_path()?.split('/').some(component => component.startsWith('.')))
            return null;
        return {name: info.get_display_name(), uri: file.get_uri(), isDirectory: false,
            icon: info.get_icon(), size: info.get_size(), modified};
    }

    private async readHistory(file: GioAPI.File, cancellable: GioAPI.Cancellable): Promise<Uint8Array> {
        const {GLib} = this.environment;
        const stream = await new Promise<GioAPI.FileInputStream>((resolve, reject) =>
            file.read_async(GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                try { resolve(source!.read_finish(result)); } catch (error) { reject(error); }
            }));
        const chunks: Uint8Array[] = [];
        let length = 0;
        try {
            while (true) {
                const bytes = await new Promise<Uint8Array>((resolve, reject) =>
                    stream.read_bytes_async(Math.min(32768, RECENT_HISTORY_MAX_BYTES + 1 - length),
                        GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                            try { resolve(source!.read_bytes_finish(result).get_data()!); } catch (error) { reject(error); }
                        }));
                if (!bytes?.length)
                    break;
                length += bytes.length;
                if (length > RECENT_HISTORY_MAX_BYTES)
                    throw new Error('Historique trop volumineux (limite : 4 Mio)');
                chunks.push(bytes);
            }
        } finally {
            await new Promise<void>((resolve, reject) => stream.close_async(GLib.PRIORITY_DEFAULT, null, (source, result) => {
                try { source!.close_finish(result); resolve(); } catch (error) { reject(error); }
            }));
        }
        const contents = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks) {
            contents.set(chunk, offset);
            offset += chunk.length;
        }
        return contents;
    }

    private async readRecent(days: number, now: number, cancellable: GioAPI.Cancellable): Promise<SmartStackResult> {
        const {Gio, GLib, privacy} = this.environment;
        if (!privacy.get_boolean('remember-recent-files'))
            return {files: [], message: 'Historique des fichiers récents désactivé dans GNOME'};
        let contents: Uint8Array;
        try {
            contents = await this.readHistory(this.source('recent')!, cancellable);
        } catch (error) {
            if (error instanceof GLib.Error && error.matches(Gio.io_error_quark(), Gio.IOErrorEnum.NOT_FOUND))
                return {files: [], message: 'Aucun historique de fichiers récents'};
            throw error;
        }
        const bookmarks = new GLib.BookmarkFile();
        if (!bookmarks.load_from_data(contents))
            throw new Error('Historique des fichiers récents invalide');
        const selected = recentCandidates(bookmarks, days, now);
        const files: SmartStackEntry[] = [];
        const seen = new Set<string>();
        let unavailable = selected.ignored;
        for (const candidate of selected.candidates) {
            if (cancellable.is_cancelled())
                throw new Error('Lecture de la pile annulée');
            if (!privacy.get_boolean('remember-recent-files'))
                return {files: [], message: 'Historique des fichiers récents désactivé dans GNOME'};
            const file = Gio.File.new_for_uri(candidate.uri);
            if (!file.is_native() || seen.has(file.get_uri()))
                continue;
            seen.add(file.get_uri());
            try {
                const entry = this.entry(file, await this.fileInfo(file, cancellable), candidate.modified);
                if (entry)
                    files.push(entry);
            } catch (error) {
                if (cancellable.is_cancelled())
                    throw error;
                if (!(error instanceof GLib.Error) ||
                    ![Gio.IOErrorEnum.NOT_FOUND, Gio.IOErrorEnum.PERMISSION_DENIED, Gio.IOErrorEnum.NOT_DIRECTORY]
                        .some(code => error.matches(Gio.io_error_quark(), code)))
                    throw error;
                unavailable++;
            }
            if (files.length === SMART_STACK_LIMIT)
                break;
        }
        if (!privacy.get_boolean('remember-recent-files'))
            return {files: [], message: 'Historique des fichiers récents désactivé dans GNOME'};
        return {files, message: unavailable ? `${unavailable} entrée(s) indisponible(s) ou incomplète(s) ignorée(s)` : ''};
    }

    private async readDownloads(days: number, now: number, cancellable: GioAPI.Cancellable): Promise<SmartStackResult> {
        const {Gio, GLib} = this.environment;
        const folder = this.source('downloads');
        if (!folder)
            return {files: [], message: 'Dossier Téléchargements non configuré dans GNOME'};
        const enumerator = await new Promise<GioAPI.FileEnumerator>((resolve, reject) =>
            folder.enumerate_children_async(FILE_ATTRIBUTES, Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
                GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                    try { resolve(source!.enumerate_children_finish(result)); } catch (error) { reject(error); }
                }));
        let files: SmartStackEntry[] = [];
        try {
            while (true) {
                const batch = await new Promise<GioAPI.FileInfo[]>((resolve, reject) =>
                    enumerator.next_files_async(64, GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                        try { resolve(source!.next_files_finish(result)); } catch (error) { reject(error); }
                    }));
                if (!batch.length)
                    break;
                for (const info of batch) {
                    const modified = info.get_attribute_uint64('time::modified');
                    if (!inPeriod(modified, days, now) || isPartialDownloadName(info.get_name()))
                        continue;
                    const entry = this.entry(folder.get_child(info.get_name()), info, modified);
                    if (entry)
                        files.push(entry);
                }
                files = newestFirst(files).slice(0, SMART_STACK_LIMIT);
            }
        } finally {
            await new Promise<void>((resolve, reject) => enumerator.close_async(GLib.PRIORITY_DEFAULT, null, (source, result) => {
                try { source!.close_finish(result); resolve(); } catch (error) { reject(error); }
            }));
        }
        return {files, message: ''};
    }
}
