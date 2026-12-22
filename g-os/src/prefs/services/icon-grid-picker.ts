import Gio from 'gi://Gio';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {searchPopover} from './search-popover.ts';

export type IconSetter = (image: Gtk.Image, name: string) => void;

const GRID_ICON_SIZE = 64;
const BUTTON_ICON_SIZE = 24;

/**
 * A drop-down of icon names shown as a searchable grid of 64 px icons in a popover. Its `selected` property is an
 * index, and it notifies `notify::selected` as a Gtk.DropDown does, so GEF's `(selectedChange)` works unchanged. Its button
 * shows `gicon`, which is not always one of the names: it may be an image file.
 */
const IconGridPicker = GObject.registerClass({
    Properties: {
        model: GObject.ParamSpec.object('model', 'Model', 'The icon names', GObject.ParamFlags.READWRITE, Gtk.StringList.$gtype),
        selected: GObject.ParamSpec.int('selected', 'Selected', 'Index of the chosen name', GObject.ParamFlags.READWRITE,
            -1, 0x7fffffff, -1),
        gicon: GObject.ParamSpec.object('gicon', 'Icon', 'The icon the button shows', GObject.ParamFlags.READWRITE, Gio.Icon.$gtype),
    },
}, class IconGridPicker extends Gtk.Box {
    private names: Gtk.StringList | null = null;
    private index = -1;
    setIcon: IconSetter = () => {};
    private readonly button = new Gtk.MenuButton({valign: Gtk.Align.CENTER});
    private readonly buttonImage = new Gtk.Image({pixel_size: BUTTON_ICON_SIZE});
    private readonly grid = new Gtk.GridView({min_columns: 4, max_columns: 6, single_click_activate: true,
        factory: this.gridFactory()});
    private readonly search = searchPopover(this.grid, 470);

    constructor(props: Partial<Gtk.Box.ConstructorProps> = {}) {
        super({orientation: Gtk.Orientation.HORIZONTAL, valign: Gtk.Align.CENTER, ...props});
        this.button.set_child(this.buttonImage);
        this.button.set_popover(this.search.popover);
        // Beside the button, the popover can slide up or down to stay whole on a small screen; below it, it cannot.
        this.search.popover.set_position(Gtk.PositionType.LEFT);
        this.append(this.button);
        this.grid.connect('activate', (_grid: Gtk.GridView, position: number) => this.choose(position));
    }

    get model(): Gtk.StringList | null {
        return this.names;
    }

    set model(names: Gtk.StringList | null) {
        this.names = names;
        const filtered = names ? Gtk.FilterListModel.new(names, this.search.filter) : null;
        this.grid.set_model(filtered ? Gtk.SingleSelection.new(filtered) : null);
        this.updateTooltip();
        this.notify('model');
    }

    get selected(): number {
        return this.index;
    }

    set selected(index: number) {
        if (this.index === index)
            return;
        this.index = index;
        this.updateTooltip();
        this.notify('selected');
    }

    get gicon(): Gio.Icon | null {
        return this.buttonImage.gicon;
    }

    set gicon(icon: Gio.Icon | null) {
        this.buttonImage.gicon = icon!;
        this.notify('gicon');
    }

    private updateTooltip(): void {
        const name = this.nameAt(this.index);
        const text = name ? `Choisir une icône (${name})` : 'Choisir une icône';
        this.button.set_tooltip_text(text);
        this.button.update_property([Gtk.AccessibleProperty.LABEL], [text]);
    }

    private nameAt(index: number): string {
        return this.names && index >= 0 && index < this.names.get_n_items() ? this.names.get_string(index) ?? '' : '';
    }

    private choose(position: number): void {
        const item = this.grid.get_model()?.get_item(position) as Gtk.StringObject | null;
        if (!item || !this.names)
            return;
        const name = item.get_string();
        for (let index = 0; index < this.names.get_n_items(); index++) {
            if (this.names.get_string(index) === name) {
                this.selected = index;
                break;
            }
        }
        this.search.popover.popdown();
    }

    private gridFactory(): Gtk.SignalListItemFactory {
        const factory = new Gtk.SignalListItemFactory();
        factory.connect('setup', (_factory: unknown, object: GObject.Object) => {
            (object as Gtk.ListItem).set_child(new Gtk.Image({pixel_size: GRID_ICON_SIZE}));
        });
        factory.connect('bind', (_factory: unknown, object: GObject.Object) => {
            const listItem = object as Gtk.ListItem;
            const image = listItem.get_child() as Gtk.Image;
            const name = (listItem.get_item() as Gtk.StringObject).get_string();
            this.setIcon(image, name);
            image.set_tooltip_text(name);
        });
        return factory;
    }
});

/**
 * The grid picker of the preferences, its icons set through `setIcon` (the GNOME logo file included).
 * Its model and selection are given with the other properties and applied as GEF binds them.
 */
export function createIconGridPicker(props: Record<string, unknown>, setIcon: IconSetter): Gtk.Box {
    const {model, selected, gicon, ...rest} = props;
    const picker = new IconGridPicker(rest as Partial<Gtk.Box.ConstructorProps>);
    picker.setIcon = setIcon;
    picker.model = (model as Gtk.StringList | undefined) ?? null;
    picker.selected = typeof selected === 'number' ? selected : -1;
    picker.gicon = (gicon as Gio.Icon | undefined) ?? null;
    return picker;
}
