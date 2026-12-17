import type Gtk from 'gi://Gtk';

export function createIconListFactory(gtk: typeof Gtk,
    setIcon: (image: Gtk.Image, name: string) => void): Gtk.SignalListItemFactory {
    const factory = new gtk.SignalListItemFactory();
    const children = new WeakMap<Gtk.ListItem, {
        image: Gtk.Image; label: Gtk.Label; check: Gtk.Image; selectedSignal: number;
    }>();
    factory.connect('setup', (_factory, object) => {
        if (!(object instanceof gtk.ListItem))
            throw new Error('Invalid icon selector list item');
        const box = new gtk.Box({orientation: gtk.Orientation.HORIZONTAL, spacing: 8});
        const image = new gtk.Image({pixel_size: 20});
        const label = new gtk.Label({xalign: 0, hexpand: true});
        const check = new gtk.Image({icon_name: 'object-select-symbolic', visible: false});
        box.append(image);
        box.append(label);
        box.append(check);
        object.set_child(box);
        const selectedSignal = object.connect('notify::selected', () => {
            check.visible = object.get_selected();
        });
        children.set(object, {image, label, check, selectedSignal});
    });
    factory.connect('bind', (_factory, object) => {
        if (!(object instanceof gtk.ListItem))
            throw new Error('Invalid icon selector list item');
        const item = object.get_item();
        const widgets = children.get(object);
        if (!(item instanceof gtk.StringObject) || !widgets)
            throw new Error('Invalid icon selector model');
        const name = item.get_string();
        setIcon(widgets.image, name);
        widgets.label.set_text(name);
        widgets.check.visible = object.get_selected();
    });
    factory.connect('teardown', (_factory, object) => {
        if (!(object instanceof gtk.ListItem))
            throw new Error('Invalid icon selector list item');
        const widgets = children.get(object);
        if (widgets) {
            object.disconnect(widgets.selectedSignal);
            children.delete(object);
        }
        object.set_child(null);
    });
    return factory;
}
