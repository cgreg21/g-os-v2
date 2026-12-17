/**
 * Lifetime of one widget view. Callbacks given to the api run guarded: an exception is reported to the widget
 * manager instead of breaking GNOME Shell, and nothing runs once the view is destroyed.
 */
export class ViewScope {
  private readonly cleanups: (() => void)[] = [];
  private readonly pending = new Set<() => void>();
  disposed = false;

  constructor(private readonly report: (error: unknown) => void) {}

  add(cleanup: () => void): void {
    if (!this.disposed) {
      this.cleanups.push(cleanup);
      return;
    }
    this.run(cleanup);
  }

  guard<Args extends unknown[], Result>(callback: (...args: Args) => Result): (...args: Args) => Result | undefined {
    return (...args: Args) => {
      if (this.disposed) return undefined;
      try {
        return callback(...args);
      } catch (error) {
        this.report(error);
        return undefined;
      }
    };
  }

  /** Tracks an asynchronous operation; `cancel` runs if the view is destroyed first. Returns `done`. */
  track(cancel: () => void): () => void {
    this.pending.add(cancel);
    return () => this.pending.delete(cancel);
  }

  /** A rejected promise for calls made after destruction. */
  rejectIfDisposed(): Promise<never> | undefined {
    return this.disposed ? Promise.reject(new Error('Widget detruit')) : undefined;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const cancel of this.pending) this.run(cancel);
    this.pending.clear();
    for (const cleanup of this.cleanups.splice(0).reverse()) this.run(cleanup);
  }

  private run(callback: () => void): void {
    try {
      callback();
    } catch (error) {
      this.report(error);
    }
  }
}
