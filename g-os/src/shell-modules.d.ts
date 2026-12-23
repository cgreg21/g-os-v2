// Modules of GNOME Shell 51 that have no published types yet.
declare module 'resource:///org/gnome/shell/ui/qrCode.js' {
  import type St from 'gi://St';

  /** A QR code drawn in the text colour of the theme. */
  export class QrCode extends St.Bin {
    constructor(params: { width: number; height: number; text?: string });
    text: string;
  }
}
