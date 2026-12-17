export const DBUS_MENU_XML = `<node><interface name="com.canonical.dbusmenu">
<method name="GetLayout"><arg type="i" direction="in"/><arg type="i" direction="in"/><arg type="as" direction="in"/><arg type="u" direction="out"/><arg type="(ia{sv}av)" direction="out"/></method>
<method name="AboutToShow"><arg type="i" direction="in"/><arg type="b" direction="out"/></method>
<method name="Event"><arg type="i" direction="in"/><arg type="s" direction="in"/><arg type="v" direction="in"/><arg type="u" direction="in"/></method>
<signal name="LayoutUpdated"><arg type="u"/><arg type="i"/></signal>
<signal name="ItemsPropertiesUpdated"><arg type="a(ia{sv})"/><arg type="a(ias)"/></signal>
</interface></node>`;

export function decodeDbusMenuLayout(layout) {
    const nodes = new Map();
    const unpack = value => typeof value?.deep_unpack === 'function' ? value.deep_unpack() : value;
    const visit = (value, depth) => {
        const tuple = unpack(value);
        if (depth > 8 || nodes.size >= 512 || !Array.isArray(tuple) || tuple.length !== 3 ||
            !Number.isInteger(tuple[0]) || tuple[0] < 0 || nodes.has(tuple[0]) ||
            !tuple[1] || typeof tuple[1] !== 'object' || !Array.isArray(tuple[2]))
            throw new Error('Invalid or oversized DBusMenu layout');
        const properties = Object.fromEntries(Object.entries(tuple[1]).map(([key, property]) => [key, unpack(property)]));
        const node = {id: tuple[0], properties, children: [] as any[], model: null as any};
        nodes.set(node.id, node);
        node.children = tuple[2].map(child => visit(child, depth + 1));
        return node;
    };
    return {root: visit(layout, 0), nodes};
}
