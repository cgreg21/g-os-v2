/**
 * The few file operations the widget store needs. The extension uses the Gio implementation
 * (gio-file-system.ts); tests use a Node implementation. Paths are absolute and use `/`.
 */
export interface WidgetFileEntry {
  readonly name: string;
  readonly type: 'file' | 'directory' | 'other';
  /** Size in bytes, for files. */
  readonly size: number;
  /** When it was last changed, in microseconds. */
  readonly modified?: number;
}

export interface WidgetFileSystem {
  exists(path: string): boolean;
  readText(path: string): string;
  /** Writes through a temporary file then renames it, so a crash never leaves a half-written file. */
  writeTextAtomic(path: string, text: string): void;
  /** Lists a directory without following links. */
  list(path: string): WidgetFileEntry[];
  makeDirectory(path: string): void;
  copyFile(source: string, destination: string): void;
  /** Removes a file or a directory tree. Missing paths are ignored. */
  remove(path: string): void;
  /** Renames within the same file system, used to publish a staged install in one step. */
  rename(source: string, destination: string): void;
  /** file:// URI of a path, for `import()` and the theme. */
  uri(path: string): string;
}

export function joinPath(...parts: string[]): string {
  return parts.join('/').replace(/\/{2,}/g, '/');
}
