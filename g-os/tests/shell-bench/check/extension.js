// Test only: after g-os is enabled, describes its actors in /tmp/check.json and takes /tmp/shot.png.
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const describe = (actor, depth = 0, max = 6) => {
    const box = actor.get_allocation_box?.();
    const out = {
        type: actor.constructor.$gtype?.name ?? actor.constructor.name,
        name: actor.name || undefined,
        cls: actor.style_class || undefined,
        visible: actor.visible,
        box: box ? [Math.round(box.x1), Math.round(box.y1), Math.round(box.x2 - box.x1), Math.round(box.y2 - box.y1)] : undefined,
        text: actor.text ?? actor.get_text?.() ?? undefined,
        icon: actor.icon_name ?? actor.gicon?.to_string?.() ?? undefined,
    };
    if (depth < max) {
        const children = actor.get_children().map(c => describe(c, depth + 1, max));
        if (children.length) out.children = children;
    }
    return out;
};

const find = (root, test, found = []) => {
    if (test(root)) found.push(root);
    root.get_children().forEach(child => find(child, test, found));
    return found;
};

export default class Check extends Extension {
    enable() {
        this._id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 6000, () => {
            this._id = 0;
            const result = {};
            try {
                const gos = Main.extensionManager.lookup('g-os-2@greg.local');
                result.state = gos?.state;
                result.error = gos?.error ? String(gos.error) : null;
                const script = GLib.getenv('GOS_CHECK');
                if (script) result.script = new Function('Main', 'St', 'find', 'describe', 'global', GLib.file_get_contents(script)[1].toString())(Main, St, find, describe, global);
                const bars = find(global.stage, a => a instanceof St.Widget && a.has_style_class_name?.('g-os-secondary-panel'));
                result.bars = bars.map(bar => describe(bar));
            } catch (e) {
                result.checkError = `${e}\n${e.stack}`;
            }
            GLib.file_set_contents('/tmp/check.json', JSON.stringify(result, null, 1));
            // A second later, so that a menu opened by the script has finished its animation.
            this._id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Number(GLib.getenv('SHOT_DELAY') ?? 1000), () => {
                this._id = 0;
                const shot = new Shell.Screenshot();
                const stream = Gio.File.new_for_path('/tmp/shot.png').replace(null, false, 0, null);
                shot.screenshot(false, stream).then(() => stream.close(null)).catch(e => log(`shot ${e}`));
                return GLib.SOURCE_REMOVE;
            });
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        if (this._id) GLib.source_remove(this._id);
    }
}
