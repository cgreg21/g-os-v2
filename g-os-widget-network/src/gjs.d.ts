declare module 'gi://St' { const St: unknown; export default St; }
declare module 'gi://Clutter' { const Clutter: unknown; export default Clutter; }
declare module 'gi://GLib' {
  const GLib: {
    file_get_contents(path: string): [boolean, Uint8Array];
    get_monotonic_time(): number;
  };
  export default GLib;
}
