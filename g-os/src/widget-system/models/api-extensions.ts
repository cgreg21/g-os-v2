import type { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { NextEvent } from '../../panel/models/next-event.ts';
import type { Rect, Rgb } from '../../wallpaper/models/backdrop.ts';

/**
 * Parts of the widget `api` that belong to other features. Each feature service provides its part when it
 * starts: the panel gives the shared timer, weather and system data; the media service the player; the Dock
 * its tooltips and built-in Dock views. A widget calling a part whose feature is off gets a clear error.
 */
export interface WidgetApiExtensionMap {
  tooltip: (screen: unknown, actor: unknown, title: string | (() => string), options?: Record<string, unknown>) => void;
  systemData: () => { subscribe(callback: () => void): () => void; system?: unknown; systemError?: string };
  sharedTimer: () => unknown;
  media: {
    state(): unknown;
    action(action: string): void;
    cycle(): void;
    retain(): () => void;
    subscribe(callback: () => void): () => void;
    /** Where the track is, in seconds; null when the player does not tell. */
    position(): Promise<number | null>;
    /** The bar of the position in the track, as an actor. */
    progress(scope: { add(cleanup: () => void): void }): unknown;
  };
  weather: (location: string, callback: () => void) => { unsubscribe(): void; read(): { weather: unknown; error?: string } };
  /** The next event of the calendars, at once then at each change. */
  nextEvent: (callback: (event: NextEvent | null) => void, scope: { add(cleanup: () => void): void }) => void;
  /** The colour of the wallpaper under parts of the stage; null where it cannot be read. */
  backdrop: { colorsUnder(areas: readonly Rect[]): Promise<(Rgb | null)[]>; watch(callback: () => void): () => void };
  monthCalendar: (scope: { add(cleanup: () => void): void }) => unknown;
  openManager: (target: string, monitor: string, instance: string) => void;
}

export class WidgetApiExtensions implements Service {
  private readonly parts = new Map<keyof WidgetApiExtensionMap, unknown>();

  start(): void {}

  stop(): void {
    this.parts.clear();
  }

  provide<K extends keyof WidgetApiExtensionMap>(name: K, part: WidgetApiExtensionMap[K], scope: ResourceScope): void {
    this.parts.set(name, part);
    scope.add(() => {
      if (this.parts.get(name) === part) this.parts.delete(name);
    });
  }

  get<K extends keyof WidgetApiExtensionMap>(name: K): WidgetApiExtensionMap[K] {
    const part = this.parts.get(name);
    if (!part) throw new Error(`Fonction indisponible : ${name} (la fonction de g-os correspondante est désactivée).`);
    return part as WidgetApiExtensionMap[K];
  }

  has(name: keyof WidgetApiExtensionMap): boolean {
    return this.parts.has(name);
  }
}
