import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import {searchPopover} from './search-popover.ts';

const SAMPLE = 'Portez ce vieux whisky 0123';
const THEME_FONT = 'Police du thème';

/** `text` drawn in a font family, as Pango markup. */
const inFamily = (family: string, text: string, size: string) =>
    `<span font_family="${GLib.markup_escape_text(family, -1)}" size="${size}">${GLib.markup_escape_text(text, -1)}</span>`;

/**
 * A drop-down of the installed font families, each with a sample drawn in that font, under a search field. Its `family`
 * property is the chosen name, empty for the theme font; its button shows the name in its own font.
 */
const FontPicker = GObject.registerClass({
    Properties: {
        family: GObject.ParamSpec.string('family', 'Family', 'The chosen font family', GObject.ParamFlags.READWRITE, ''),
    },
}, class FontPicker extends Gtk.Box {
    private chosen = '';
    private families: string[] = [];
    private readonly selection = new Gtk.SingleSelection();
    private readonly buttonLabel = new Gtk.Label({label: THEME_FONT, ellipsize: Pango.EllipsizeMode.END, max_width_chars: 24});
    private readonly button = new Gtk.MenuButton({valign: Gtk.Align.CENTER, always_show_arrow: true, child: this.buttonLabel,
        tooltip_text: 'Choisir une police'});
    private readonly list = new Gtk.ListView({single_click_activate: true, factory: sampleFactory()});
    private readonly search = searchPopover(this.list, 420);

    constructor(props: Partial<Gtk.Box.ConstructorProps> = {}) {
        super({valign: Gtk.Align.CENTER, ...props});
        this.button.set_popover(this.search.popover);
        // Beside the button, the popover can slide up or down to stay whole on a small screen; below it, it cannot.
        this.search.popover.set_position(Gtk.PositionType.LEFT);
        this.append(this.button);
        this.search.popover.connect('show', () => this.showFamilies());
        this.list.connect('activate', (_list: Gtk.ListView, position: number) => {
            this.family = (this.list.get_model()?.get_item(position) as Gtk.StringObject).get_string();
            this.search.popover.popdown();
        });
    }

    get family(): string {
        return this.chosen;
    }

    set family(family: string) {
        if (this.chosen === family)
            return;
        this.chosen = family;
        this.buttonLabel.set_markup(inFamily(family, family || THEME_FONT, 'medium'));
        this.notify('family');
    }

    /** The families are read at the first opening: a page has several pickers. The list opens on the current font. */
    private showFamilies(): void {
        if (!this.list.get_model()) {
            this.families = this.get_pango_context().list_families().map(family => family.get_name())
                .sort((first, second) => first.localeCompare(second));
            const names = Gtk.FilterListModel.new(Gtk.StringList.new(this.families), this.search.filter);
            this.selection.set_autoselect(false);
            this.selection.set_can_unselect(true);
            this.selection.set_model(names);
            this.list.set_model(this.selection);
        }
        const current = this.families.indexOf(this.chosen);
        this.selection.set_selected(current < 0 ? Gtk.INVALID_LIST_POSITION : current);
        if (current < 0)
            return;
        // The list can only scroll once it has its size.
        this.list.add_tick_callback(() => {
            if (this.list.get_height() === 0)
                return GLib.SOURCE_CONTINUE;
            this.list.scroll_to(current, Gtk.ListScrollFlags.NONE, null);
            return GLib.SOURCE_REMOVE;
        });
    }
});

/** One family: its name in the interface font, readable even for a symbol font, above the sample. */
function sampleFactory(): Gtk.SignalListItemFactory {
    const factory = new Gtk.SignalListItemFactory();
    factory.connect('setup', (_factory: unknown, object: GObject.Object) => {
        const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 2, margin_top: 6, margin_bottom: 6});
        box.append(new Gtk.Label({xalign: 0, ellipsize: Pango.EllipsizeMode.END, css_classes: ['caption', 'dim-label']}));
        box.append(new Gtk.Label({xalign: 0, ellipsize: Pango.EllipsizeMode.END}));
        (object as Gtk.ListItem).set_child(box);
    });
    factory.connect('bind', (_factory: unknown, object: GObject.Object) => {
        const item = object as Gtk.ListItem;
        const family = (item.get_item() as Gtk.StringObject).get_string();
        const box = item.get_child() as Gtk.Box;
        (box.get_first_child() as Gtk.Label).set_label(family);
        (box.get_last_child() as Gtk.Label).set_markup(inFamily(family, SAMPLE, 'x-large'));
    });
    return factory;
}

/** The font picker of the preferences; its family is applied after its construction, as GEF binds it. */
export function createFontPicker({family, ...props}: Record<string, unknown>): Gtk.Box {
    const picker = new FontPicker(props as Partial<Gtk.Box.ConstructorProps>);
    picker.family = typeof family === 'string' ? family : '';
    return picker;
}
