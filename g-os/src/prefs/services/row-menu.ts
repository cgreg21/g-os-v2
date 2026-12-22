import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

/** An action of a row's menu. `separator` starts a new group of actions, as the macOS menus do. */
export interface RowAction {
    readonly label: string;
    readonly run: () => void;
    readonly separator?: boolean;
}

/** The actions of each row, by the key the row's menu button carries as its name. */
const providers = new Map<string, () => readonly RowAction[]>();

/**
 * Registers the actions of a row under `key`. They are read again each time the row's menu opens, so a label such
 * as "Verrouiller" or "Déverrouiller" always follows the state of the widget. Returns the key, for the template.
 */
export function provideRowActions(key: string, actions: () => readonly RowAction[]): string {
    providers.set(key, actions);
    return key;
}

/**
 * The "⋯" button of a row. The template gives it the key of its row as name (a GObject property, so GEF can bind it);
 * the actions are looked up when the menu opens.
 */
export function createRowMenu(props: Record<string, unknown> = {}): Gtk.MenuButton {
    const button = new Gtk.MenuButton({valign: Gtk.Align.CENTER, icon_name: 'view-more-symbolic', tooltip_text: 'Actions', ...props});
    button.add_css_class('flat');
    const group = new Gio.SimpleActionGroup();
    button.insert_action_group('row', group);
    // GTK greys out a menu button that has neither a menu nor this function.
    button.set_create_popup_func(() => {
        const actions = providers.get(button.name)?.() ?? [];
        for (const name of group.list_actions()) group.remove_action(name);
        const menu = new Gio.Menu();
        let section: Gio.Menu | null = null;
        actions.forEach((action, index) => {
            if (!section || action.separator) {
                section = new Gio.Menu();
                menu.append_section(null, section);
            }
            const name = `action-${index}`;
            const simple = Gio.SimpleAction.new(name, null);
            simple.connect('activate', () => action.run());
            group.add_action(simple);
            section.append(action.label, `row.${name}`);
        });
        button.menu_model = menu;
    });
    return button;
}
