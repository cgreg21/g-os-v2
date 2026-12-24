/**
 * What a widget shows where room is scarce: a line of the top bar (`line`), a tile of the Dock (`large`, `square`).
 * The widget says what, g-os draws it, so that every widget looks the same there.
 */
export type CompactFormat = 'line' | 'large' | 'square';

/** One kind of picture: a drawing, a cover, a ring, a page (a text under a caption) or an icon. */
export interface CompactPicture {
  /** The name of a symbolic icon; also in the middle of a ring without text, and in place of a cover that is missing. */
  readonly icon?: string;
  /** The icon of the theme in full colour, if it has one. */
  readonly colored?: boolean;
  /** An icon of the widget itself, in place of a name. */
  readonly gicon?: unknown;
  /** What the widget draws itself, over the whole picture: a `DrawFunction` of the framework. */
  readonly draw?: unknown;
  /** The address of a local picture; empty for none. */
  readonly cover?: string;
  /** From 0 to 100. */
  readonly ring?: number;
  /** In the ring or under the icon, on one or more lines; beside the picture in the top bar. */
  readonly text?: string;
  /** Above the text, as the month on the page of a calendar. */
  readonly caption?: string;
  /** To be noticed: a disk that is nearly full. */
  readonly alert?: boolean;
}

export interface CompactControl {
  readonly icon: string;
  /** In place of the named icon, in full colour and as large as a picture: an application, a folder. */
  readonly gicon?: unknown;
  readonly name: string;
  /** Yes unless told otherwise. */
  readonly enabled?: boolean;
  /** The one the top bar and the square format have room for. */
  readonly primary?: boolean;
  readonly run: () => void;
}

export interface CompactView {
  readonly pictures?: readonly CompactPicture[];
  readonly title?: string;
  readonly detail?: string;
  /** Of the texts and of the icons. */
  readonly color?: string;
  /** The least width of each text in the top bar, in pixels: the other items do not move with a value that changes a lot. */
  readonly textWidth?: number;
  /** A thin line, from 0 to 1. */
  readonly progress?: number | null;
  /** In the Dock, they take the place of the texts under the pointer; without a text, they are always there. */
  readonly controls?: readonly CompactControl[];
  /** Keeps the button of the square format in sight: the picture alone would not tell that a player is paused. */
  readonly showControl?: boolean;
  /** The tooltip of the Dock, when the title and the detail do not make a good one. */
  readonly name?: string;
}

/** This part of the `api` of a widget. */
export interface CompactApi {
  /** Null on the desktop, where the widget draws itself. */
  readonly compactFormat: CompactFormat | null;
  /** Shows the view in place of what the widget returns: from `create` on, then at each change. */
  compact(view: CompactView): void;
  /**
   * Takes the widget away, wherever it is, while it has no data: a player that is closed, no accessory. It comes back
   * with `setEmpty(false)`. While the layout is edited, its icon (`icon` in widget.json) is there to be moved.
   */
  setEmpty(empty: boolean): void;
  /**
   * Asks to be seen for as long as something is going on: music that plays, a timer that runs, a low battery. The stack
   * of the widget shows it, unless the user chose another one since. Missing from the first versions of g-os.
   */
  setCalling?(calling: boolean): void;
}
