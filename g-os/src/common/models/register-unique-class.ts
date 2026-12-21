// GObject type names are process-wide, and GNOME Shell re-evaluates extension
// modules on every enable. A fixed name would then be registered twice and GJS
// throws "Type name ... is already registered". A name unique to this
// evaluation avoids the clash; the older type is left alone.
export function registerUniqueClass<T>(GObject: any, name: string, cls: T): T {
  const suffix = Math.random().toString(36).slice(2, 10);
  return GObject.registerClass({GTypeName: `${name}${suffix}`}, cls);
}
