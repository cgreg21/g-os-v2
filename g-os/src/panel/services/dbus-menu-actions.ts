import {MenuSignals} from './menu-signals.ts';

export class DbusMenuActions extends MenuSignals {
    constructor(client) { super(); this.client = client; }
    has_action(name) { return /^\d+$/.test(name) && this.client.nodes.has(Number(name)); }
    get_action_enabled(name) {
        const node = this.client.nodes.get(Number(name));
        return Boolean(node && node.properties.enabled !== false && node.properties.visible !== false &&
            node.properties.type !== 'separator' && node.children.length === 0 && node.properties['children-display'] !== 'submenu');
    }
    get_action_state(name) {
        const node = this.client.nodes.get(Number(name));
        return ['checkmark', 'radio'].includes(node?.properties['toggle-type'])
            ? new this.client.GLib.Variant('b', node.properties['toggle-state'] === 1) : null;
    }
    get_action_parameter_type() { return null; }
    activate_action(name) {
        if (!this.client.disposed && this.has_action(name) && this.get_action_enabled(name))
            this.client.event(Number(name));
    }
}
