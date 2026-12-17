import type { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';

type OpenDesktopMenu = (monitorIndex: number, x: number, y: number, width: number, height: number) => void;

/**
 * The desktop right-click menu, opened from elsewhere (the panel title on the desktop). The desktop icons
 * provide it while they run; without them the call does nothing.
 */
export class DesktopMenuService implements Service {
  private opener: OpenDesktopMenu | undefined;

  start(): void {}

  stop(): void {
    this.opener = undefined;
  }

  provide(opener: OpenDesktopMenu, scope: ResourceScope): void {
    this.opener = opener;
    scope.add(() => {
      if (this.opener === opener) this.opener = undefined;
    });
  }

  open(monitorIndex: number, x: number, y: number, width = 0, height = 0): boolean {
    this.opener?.(monitorIndex, x, y, width, height);
    return Boolean(this.opener);
  }
}
