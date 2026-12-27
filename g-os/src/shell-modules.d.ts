// Modules of GNOME Shell 51 that have no published types yet.
declare module 'resource:///org/gnome/shell/ui/qrCode.js' {
  import type St from 'gi://St';

  /** A QR code drawn in the text colour of the theme. */
  export class QrCode extends St.Bin {
    constructor(params: { width: number; height: number; text?: string });
    text: string;
  }
}

declare module 'resource:///org/gnome/shell/ui/screenshot.js' {
  import type Shell from 'gi://Shell';
  import type St from 'gi://St';

  /** Lets the user press a pixel; the promise fails, or gives null, when they give up. */
  export class PickPixel extends St.Widget {
    constructor(screenshot: Shell.Screenshot);
    pickAsync(): Promise<{ red: number; green: number; blue: number } | null>;
  }

  /** Lets the user draw a rectangle, in the same way. */
  export class SelectArea extends St.Widget {
    selectAsync(): Promise<{ x: number; y: number; width: number; height: number } | null>;
  }
}

/** The popup that shows the workspaces when the keyboard changes them. */
declare module 'resource:///org/gnome/shell/ui/workspaceSwitcherPopup.js' {
  import type Clutter from 'gi://Clutter';
  import type St from 'gi://St';
  export class MonitorWorkspaceSwitcherPopup extends Clutter.Actor {
    _list: St.BoxLayout;
    redisplay(current: number): void;
  }
  export class WorkspaceSwitcherPopup extends Clutter.Actor {
    display(current: number): void;
  }
}

declare module 'resource:///org/gnome/shell/misc/keyboardManager.js' {
  export function getKeyboardManager(): { isLocked(): boolean };
}
