declare module 'gi://St' { const St: unknown; export default St; }
declare module 'gi://Clutter' { const Clutter: unknown; export default Clutter; }
declare module 'gi://Pango' { const Pango: any; export default Pango; }
declare module 'gi://GLib' {
  const GLib: {
    DateTime: { new_now(tz: unknown): { format(pattern: string): string | null } };
    TimeZone: { new: (identifier: string) => unknown };
  };
  export default GLib;
}
