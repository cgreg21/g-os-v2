import {MenuSignals} from './menu-signals.ts';

export class DbusMenuModel extends MenuSignals {
    constructor(client, id, items = []) { super(); this.client = client; this.id = id; this.items = items; }
    get_n_items() { return this.items.length; }
    get_item_link(index, name) {
        const node = this.items[index];
        return name === 'submenu' && (node.children.length > 0 || node.properties['children-display'] === 'submenu')
            ? node.model : null;
    }
    get_item_attribute_value(index, name) {
        const node = this.items[index];
        const properties = node.properties;
        if (name === 'x-dbusmenu-enabled')
            return new this.client.GLib.Variant('b', properties.enabled !== false);
        const attributes = {
            label: typeof properties.label === 'string'
                ? properties.label.replace(/&&/g, '\u0000').replace(/&/g, '').replace(/\u0000/g, '&').replace(/_/g, '__') : '',
            action: `dbus.${node.id}`,
            'x-dbusmenu-type': properties.type ?? '',
            'x-dbusmenu-toggle-type': properties['toggle-type'] ?? '',
            accel: Array.isArray(properties.shortcut?.[0]) ? properties.shortcut[0].join('+') : '',
        };
        return typeof attributes[name] === 'string' ? new this.client.GLib.Variant('s', attributes[name]) : null;
    }
    aboutToShow() { this.client.aboutToShow(this.id); }
}
