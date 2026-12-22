import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import {createGtkRenderHost} from 'gnome-extension-framework/runtime';
import {adwList, markPrefix, suffixRow} from './adw-lists.ts';
import {createColorButton} from './color-button.ts';
import {createFontPicker} from './font-picker.ts';
import {createIconGridPicker} from './icon-grid-picker.ts';
import {createRowMenu} from './row-menu.ts';
import type {PrefsModel} from '../models/model.ts';

export const LOGO = 'gnome-logo-symbolic';
export const FALLBACK_ICON = 'application-x-executable-symbolic';
export const AUTOMATIC_ICON = 'Automatique';

type Props = Record<string, any>;

/** Sets the properties GEF gives a constructor (already in GJS snake_case). */
function assign<T extends object>(widget: T, props: Props): T {
    for (const [name, value] of Object.entries(props))
        (widget as any)[name] = value;
    return widget;
}

/**
 * Mutes the widget's signal handlers while GEF writes a bound property, so that `(selectedChange)` or
 * `(toggled)` only report the user's actions (GEF connects the events before it applies the bindings).
 */
function guarded<T>(widget: T): T {
    const target = widget as any;
    let syncing = 0;
    const setProperty = target.set_property.bind(target);
    const connect = target.connect.bind(target);
    target.set_property = (name: string, value: unknown) => {
        syncing += 1;
        try {
            setProperty(name, value);
        } finally {
            syncing -= 1;
        }
    };
    target.connect = (signal: string, handler: (...args: unknown[]) => unknown) =>
        connect(signal, (...args: unknown[]) => (syncing > 0 ? undefined : handler(...args)));
    return widget;
}

/**
 * The GTK host of the preferences templates. Besides the Gtk and Adw widgets of GEF it knows:
 * - `GosSwitchRow`, `GosSpinRow range="min max step"`, `GosComboRow choices="a|b|c"`: rows bound to the
 *   setting named by `key`, greyed out by the sensitivity rules;
 * - `AdwPreferencesPage`, `AdwPreferencesGroup` and `GosExpanderRow` (rows, not suffixes) accept `@for`,
 *   `@if` and several children (see adw-lists.ts);
 * - `GosIconPicker`, `GosColorButton`, `GosFontPicker`: the controls of `<g-os-icon-row>`, `<g-os-color-row>` and `<g-os-font-row>`,
 *   the only pickers of the templates: an icon of the theme, a colour with transparency, a font family;
 * - `GosPreviewPicture`, `GosPreviewIcon`: a 96x64 preview before the title of a row;
 * - `GosSwitch`: a guarded switch for row suffixes;
 * - `GosDialogView`: the header of a dialog, then its content; `GosDialogHeader`: its buttons, the main action (class
 *   `suggested-action`) at the end and the others at the start;
 * - `GosScrolledList`: a vertical scrolled area (220 to 500 px high);
 * - `GosButton` (flat, centred) and `GosImage` (24 px, centred) for the suffixes of a row;
 * - `GosRowMenu [name]="key"`: the "⋯" button of a row, whose actions were registered under the key (row-menu.ts);
 * - `GosChoiceRow choices="a|b"` (or `[model]`), `GosNumberRow` (`[adjustment]`), `GosDropDown choices="a|b"`, `GosCheckButton`, `GosEntryRow`: widgets whose
 *   events only report the user's actions (see `guarded`).
 */
export function createPrefsHost(model: PrefsModel) {
    const keyed = (create: (props: Props) => any, property: string) => function (props: Props) {
        const {key, ...rest} = props;
        const row = create(rest);
        model.bindRow(String(key), row, property);
        return row;
    };
    /** The GNOME logo is a file of g-os, and the automatic icon has no name in the theme. */
    const showIcon = (image: Gtk.Image, name: string) => {
        if (name === LOGO)
            image.set_from_file(`${model.path}/icons/${LOGO}.svg`);
        else
            image.set_from_icon_name(name === AUTOMATIC_ICON ? FALLBACK_ICON : name);
    };
    return createGtkRenderHost(Gtk as any, {
        adw: Adw as any,
        components: {
            GosSwitchRow: keyed(props => new Adw.SwitchRow(props), 'active'),
            GosSpinRow: keyed(({range, ...props}) => {
                const [min, max, step] = String(range).split(' ').map(Number);
                return assign(Adw.SpinRow.new_with_range(min, max, step), props);
            }, 'value'),
            GosComboRow: keyed(({choices, ...props}) =>
                new Adw.ComboRow({...props, model: Gtk.StringList.new(String(choices).split('|'))}), 'selected'),
            AdwActionRow: function (props: Props) {
                return suffixRow(new Adw.ActionRow(props));
            },
            AdwPreferencesPage: function (props: Props) {
                const page = new Adw.PreferencesPage(props);
                const {add, remove} = Adw.PreferencesPage.prototype;
                return adwList(page, 'add', group => add.call(page, group as Adw.PreferencesGroup), group => remove.call(page, group as Adw.PreferencesGroup));
            },
            AdwPreferencesGroup: function (props: Props) {
                const group = new Adw.PreferencesGroup(props);
                const {add, remove} = Adw.PreferencesGroup.prototype;
                return adwList(group, 'add', row => add.call(group, row), row => remove.call(group, row));
            },
            GosExpanderRow: function (props: Props) {
                const row = new Adw.ExpanderRow(props);
                const {add_row, remove} = Adw.ExpanderRow.prototype;
                return adwList(row, 'add_suffix', child => add_row.call(row, child), child => remove.call(row, child));
            },
            GosIconPicker: function (props: Props) {
                return guarded(createIconGridPicker(props, showIcon));
            },
            GosButton: function (props: Props) {
                const button = new Gtk.Button({valign: Gtk.Align.CENTER, ...props});
                button.add_css_class('flat');
                // An icon-only button has no text for a screen reader: its tooltip gives it the accessible name.
                const nameFromTooltip = (): void => {
                    const tooltip = button.get_tooltip_text();
                    if (!button.get_label() && tooltip) button.update_property([Gtk.AccessibleProperty.LABEL], [tooltip]);
                };
                button.connect('notify::tooltip-text', nameFromTooltip);
                nameFromTooltip();
                return button;
            },
            GosRowMenu: function (props: Props) {
                return createRowMenu(props);
            },
            GosImage: function (props: Props) {
                return new Gtk.Image({valign: Gtk.Align.CENTER, pixel_size: 24, ...props});
            },
            GosSwitch: function (props: Props) {
                return guarded(new Gtk.Switch({valign: Gtk.Align.CENTER, ...props}));
            },
            GosColorButton: function (props: Props) {
                return guarded(createColorButton(model, props));
            },
            GosFontPicker: function (props: Props) {
                return guarded(createFontPicker(props));
            },
            GosPreviewPicture: function (props: Props) {
                return markPrefix(new Gtk.Picture({width_request: 96, height_request: 64, can_shrink: true,
                    content_fit: Gtk.ContentFit.CONTAIN, ...props}));
            },
            GosPreviewIcon: function (props: Props) {
                return markPrefix(new Gtk.Image({pixel_size: 32, width_request: 96, height_request: 64, ...props}));
            },
            GosDialogView: function (props: Props) {
                const view = new Adw.ToolbarView(props);
                // GEF gives the header and the content in one box.
                (view as any).set_child = (box: Gtk.Box) => {
                    const [header, content] = [box.get_first_child()!, box.get_last_child()!];
                    box.remove(header);
                    box.remove(content);
                    view.add_top_bar(header);
                    view.content = content;
                };
                return view;
            },
            GosDialogHeader: function (props: Props) {
                const header = new Adw.HeaderBar({show_start_title_buttons: false, show_end_title_buttons: false, ...props});
                const {pack_start, pack_end, remove} = Adw.HeaderBar.prototype;
                return adwList(header, 'add_suffix',
                    button => (button.has_css_class('suggested-action') ? pack_end : pack_start).call(header, button),
                    button => remove.call(header, button));
            },
            GosScrolledList: function (props: Props) {
                return new Gtk.ScrolledWindow({min_content_height: 220, max_content_height: 500, propagate_natural_height: true,
                    hscrollbar_policy: Gtk.PolicyType.NEVER, ...props});
            },
            GosChoiceRow: function ({choices, ...props}: Props) {
                return suffixRow(guarded(new Adw.ComboRow(choices ? {...props, model: Gtk.StringList.new(String(choices).split('|'))} : props)));
            },
            GosNumberRow: function (props: Props) {
                return guarded(new Adw.SpinRow(props));
            },
            GosDropDown: function ({choices, ...props}: Props) {
                return guarded(new Gtk.DropDown({valign: Gtk.Align.CENTER, ...props, model: Gtk.StringList.new(String(choices).split('|'))}));
            },
            GosCheckButton: function (props: Props) {
                return guarded(new Gtk.CheckButton({valign: Gtk.Align.CENTER, ...props}));
            },
            GosEntryRow: function (props: Props) {
                return suffixRow(guarded(new Adw.EntryRow(props)));
            },
        } as any,
    });
}

/** A Gtk.StringList for a `[model]` binding. */
export const stringList = (items: readonly string[]) => Gtk.StringList.new([...items]);
