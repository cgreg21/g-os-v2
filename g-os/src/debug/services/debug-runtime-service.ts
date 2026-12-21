import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type {Service} from '../../app/service.js';
import {connectDebugRuntime, type DebugRuntime} from './debug-runtime.js';

type DebugRuntimeDescriptor = {
    version: number;
    socketPath: string;
    token: string;
};

/**
 * Development inspector: when a debug session writes ~/.cache/g-os-debug/session.json (mode 0600), g-os
 * connects to its socket and lets it read the actor tree. Nothing runs without that file.
 */
export class DebugRuntimeService implements Service {
    private monitor: any = null;
    private file: any = null;
    private syncSource = 0;
    private generation = 0;
    private runtime: DebugRuntime | null = null;

    start(): void {
        const directoryPath = GLib.build_filenamev([GLib.get_user_cache_dir(), 'g-os-debug']);
        GLib.mkdir_with_parents(directoryPath, 0o700);
        this.file = Gio.File.new_for_path(GLib.build_filenamev([directoryPath, 'session.json']));
        const directory = Gio.File.new_for_path(directoryPath);
        try {
            this.monitor = directory.monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES, null);
            this.monitor.connect('changed', (_monitor: unknown, file: any, otherFile: any) => {
                const target = this.file?.get_path();
                if ([file, otherFile].some(candidate => candidate?.get_path?.() === target))
                    this.queueSync();
            });
        } catch (error) {
            logError(error as Error, '[G-Os Debug] Could not monitor the debug session descriptor');
            return;
        }
        this.queueSync();
    }

    stop(): void {
        this.generation++;
        if (this.syncSource)
            GLib.source_remove(this.syncSource);
        this.syncSource = 0;
        this.monitor?.cancel();
        this.monitor = null;
        this.runtime?.close();
        this.runtime = null;
        this.file = null;
    }

    private queueSync(): void {
        if (this.syncSource)
            GLib.source_remove(this.syncSource);
        this.syncSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            this.syncSource = 0;
            void this.sync();
            return GLib.SOURCE_REMOVE;
        });
    }

    private async sync(): Promise<void> {
        const generation = ++this.generation;
        try {
            if (!this.file?.query_exists(null)) {
                this.runtime?.close();
                this.runtime = null;
                return;
            }
            const info = this.file.query_info('unix::mode', Gio.FileQueryInfoFlags.NONE, null);
            if ((info.get_attribute_uint32('unix::mode') & 0o077) !== 0)
                throw new Error('Debug session descriptor permissions must be 0600');
            const contents = await new Promise<Uint8Array>((resolve, reject) => {
                this.file.load_contents_async(null, (file: any, result: any) => {
                    try {
                        const [success, bytes] = file.load_contents_finish(result);
                        if (!success)
                            reject(new Error('Could not read debug session descriptor'));
                        else
                            resolve(bytes);
                    } catch (error) {
                        reject(error);
                    }
                });
            });
            const descriptor = JSON.parse(new TextDecoder().decode(contents)) as DebugRuntimeDescriptor;
            if (descriptor.version !== 1 || typeof descriptor.socketPath !== 'string' ||
                !GLib.path_is_absolute(descriptor.socketPath) ||
                typeof descriptor.token !== 'string' || !/^[a-f0-9]{64}$/i.test(descriptor.token))
                throw new Error('Invalid G-Os debug session descriptor');
            if (this.runtime?.socketPath === descriptor.socketPath &&
                this.runtime.token === descriptor.token && this.runtime.connected)
                return;
            const runtime = await connectDebugRuntime({socketPath: descriptor.socketPath, token: descriptor.token});
            if (generation !== this.generation) {
                runtime.close();
                return;
            }
            const previous = this.runtime;
            this.runtime = runtime;
            previous?.close();
            console.log('[G-Os Debug] Authenticated inspector runtime connected');
        } catch (error) {
            if (generation !== this.generation)
                return;
            this.runtime?.close();
            this.runtime = null;
            // A descriptor left by a closed inspector: nothing listens any more, which is not an error.
            const closed = [Gio.IOErrorEnum.CONNECTION_REFUSED, Gio.IOErrorEnum.NOT_FOUND]
                .some(code => (error as any)?.matches?.(Gio.IOErrorEnum, code));
            if (!closed)
                logError(error as Error, '[G-Os Debug] Inspector runtime connection failed');
        }
    }
}
