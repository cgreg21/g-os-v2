declare module 'gi://St' { const St: unknown; export default St; }
declare module 'gi://Clutter' { const Clutter: unknown; export default Clutter; }
declare module 'gi://Gio' { const Gio: unknown; export default Gio; }
declare module 'gi://GLib' {
  const GLib: {
    mkdir_with_parents(path: string, mode: number): number;
    path_get_dirname(path: string): string;
    filename_to_uri(path: string, host: null): string;
    idle_add(priority: number, callback: () => boolean): number;
    source_remove(id: number): void;
    PRIORITY_LOW: number;
    SOURCE_REMOVE: boolean;
  };
  export default GLib;
}
declare module 'cairo' {
  interface Surface { getWidth(): number; getHeight(): number; writeToPNG(path: string): void }
  const cairo: {
    Format: { ARGB32: number };
    ImageSurface: { new (format: number, width: number, height: number): Surface; createFromPNG(path: string): Surface };
    Context: new (surface: Surface) => import('gnome-extension-framework/runtime').StCairoContext;
  };
  export default cairo;
}
