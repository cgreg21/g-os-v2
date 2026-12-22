import type Gio from 'gi://Gio';

/** Wraps a Gio `_async`/`_finish` pair in a promise. */
export function call<T>(start: (done: (source: any, result: Gio.AsyncResult) => void) => void, finish: (source: any, result: Gio.AsyncResult) => T): Promise<T> {
    return new Promise((resolve, reject) => start((source, result) => {
        try { resolve(finish(source, result)); } catch (error) { reject(error); }
    }));
}

// Gio is only imported for its types (some callers are tested under Node): its two constants used below.
const PRIORITY_DEFAULT = 0;
const NOFOLLOW_SYMLINKS = 1;

/** Reads a folder in batches, so that a large one never blocks the Shell. The enumerator is always closed. */
export async function* folderBatches(folder: Gio.File, attributes: string,
    cancellable: Gio.Cancellable | null = null): AsyncGenerator<Gio.FileInfo[], void> {
    const enumerator = await call<Gio.FileEnumerator>(
        done => folder.enumerate_children_async(attributes, NOFOLLOW_SYMLINKS, PRIORITY_DEFAULT, cancellable, done),
        (source, result) => source.enumerate_children_finish(result));
    try {
        while (true) {
            const batch = await call<Gio.FileInfo[]>(done => enumerator.next_files_async(64, PRIORITY_DEFAULT, cancellable, done),
                (source, result) => source.next_files_finish(result));
            if (batch.length === 0)
                return;
            yield batch;
        }
    } finally {
        await call(done => enumerator.close_async(PRIORITY_DEFAULT, null, done),
            (source, result) => source.close_finish(result)).catch(() => {});
    }
}
