import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type { WidgetApiExtensionMap, WidgetApiExtensions } from '../models/api-extensions.ts';
import type { ViewScope } from '../models/view-scope.ts';
import { runProgram } from 'gnome-extension-framework/runtime';

/** Expands `~` and `~/…` to the home folder. */
export function expandHome(path: string): string {
  if (path === '~') return GLib.get_home_dir();
  return path.startsWith('~/') ? GLib.build_filenamev([GLib.get_home_dir(), path.slice(2)]) : path;
}

/** Asynchronous system readings of the widget api: CPU/memory samples, disk space and GNOME Calculator. */
export function createSystemApi(scope: ViewScope, extensions: WidgetApiExtensions) {
  let systemData: ReturnType<WidgetApiExtensionMap['systemData']> | undefined;
  let unsubscribe: (() => void) | undefined;
  let lastSample: unknown;
  const waiters = new Set<{ resolve: (value: any) => void; reject: (error: Error) => void }>();
  const systemChanged = () => {
    if (!waiters.size || !systemData || (!systemData.systemError && (!systemData.system || systemData.system === lastSample))) return;
    if (!systemData.systemError) lastSample = systemData.system;
    for (const waiter of waiters) {
      if (systemData.systemError) waiter.reject(new Error(systemData.systemError));
      else waiter.resolve(systemData.system);
    }
    waiters.clear();
  };
  scope.add(() => {
    unsubscribe?.();
    for (const waiter of waiters) waiter.reject(new Error('Widget detruit'));
    waiters.clear();
  });
  return {
    systemStats: () => (scope.rejectIfDisposed() as Promise<any> | undefined) ?? new Promise<any>((resolve, reject) => {
      try {
        systemData ??= extensions.get('systemData')();
        waiters.add({ resolve, reject });
        unsubscribe ??= systemData.subscribe(systemChanged);
        systemChanged();
      } catch (error) {
        waiters.clear();
        reject(error);
      }
    }),
    diskStats: (path: string) => (scope.rejectIfDisposed() as Promise<any> | undefined) ?? new Promise<any>((resolve, reject) => {
      const cancellable = new Gio.Cancellable();
      const done = scope.track(() => cancellable.cancel());
      Gio.File.new_for_path(expandHome(path)).query_filesystem_info_async('filesystem::size,filesystem::free', GLib.PRIORITY_DEFAULT, cancellable,
        (source: Gio.File | null, result: Gio.AsyncResult) => {
          try {
            const info = source!.query_filesystem_info_finish(result);
            resolve({ total: info.get_attribute_uint64('filesystem::size'), free: info.get_attribute_uint64('filesystem::free') });
          } catch (error) {
            reject(error);
          } finally {
            done();
          }
        });
    }),
    solve: (expression: string) => (scope.rejectIfDisposed() as Promise<any> | undefined) ?? solve(expression, scope),
  };
}

async function solve(expression: string, scope: ViewScope): Promise<string> {
  if (!expression.trim() || expression.length > 512) throw new Error('Expression vide ou trop longue');
  const cancellable = new Gio.Cancellable();
  const done = scope.track(() => cancellable.cancel());
  try {
    const output = await runProgram(Gio, ['gnome-calculator', '--solve', expression], cancellable);
    if (cancellable.is_cancelled()) throw new Error('Widget detruit');
    return output.trim();
  } finally {
    done();
  }
}
