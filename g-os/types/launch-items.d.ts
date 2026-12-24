/** What a widget can open: an application, a folder, a site or a command, as chosen in its preferences. */
export interface LaunchItem {
  readonly key: string;
  readonly name: string;
  /** A Gio icon, in full colour. */
  readonly gicon: unknown;
  /** Opens it, and closes the menu that shows the widget, if any. */
  readonly run: () => void;
}

/** This part of the `api` of a widget. */
export interface LaunchApi {
  /**
   * Reads the value of a text option whose `editor` is `launchers`: calls back at once, then when an application is
   * installed or removed. An application that is missing is left out.
   */
  watchLaunchItems(value: string, callback: (items: readonly LaunchItem[]) => void): void;
}
