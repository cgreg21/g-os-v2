import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import {createGtkRenderHost} from 'gnome-extension-framework/runtime';
import {widenPage} from './page-width.ts';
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
 * The GTK host of the preferences templates. Besides the Gtk and Adw widgets of GEF it knows:
 * - `GosSwitchRow`, `GosSpinRow range="min max step"`, `GosComboRow choices="a|b|c"`: rows bound to the
 *   setting named by `key`, greyed out by the sensitivity rules;
 * - `GosFeatureRow`: a switch bound to `key` too, which holds the options of the feature as folded rows;
 * - `GosSections`: a stack of `AdwPreferencesPage`, shown one at a time by a switcher;
 * - `GosPreviewPicture`: a 96x64 picture for the prefix of a row;
 * - `GosScrolledList`: a vertical scrolled area (220 to 500 px high);
 * - `GosButton` (flat, centred) and `GosImage` (24 px, centred) for the suffixes of a row;
 * - `GosRowMenu [name]="key"`: the "⋯" button of a row, whose actions were registered under the key (row-menu.ts);
 * - `GosChoiceRow choices="a|b"` (or `[model]`) and `GosDropDown` (the same): a choice in a fixed list.
 */
export function createPrefsHost(model: PrefsModel) {
    const keyed = (create: (props: Props) => any, property: string) => function (props: Props) {
        const {key, ...rest} = props;
        const row = create(rest);
        model.bindRow(String(key), row, property);
        return row;
    };
    return createGtkRenderHost(Gtk as any, {
        adw: Adw as any,
        components: {
            GtkColorChooserWidget: Gtk.ColorChooserWidget,
            GtkFlowBox: Gtk.FlowBox,
            AdwPreferencesRow: Adw.PreferencesRow,
            AdwButtonRow: Adw.ButtonRow,
            AdwInlineViewSwitcher: Adw.InlineViewSwitcher,
            AdwShortcutLabel: Adw.ShortcutLabel,
            GosSwitchRow: keyed(props => new Adw.SwitchRow(props), 'active'),
            GosFeatureRow: function (props: Props) {
                const row = keyed(rest => new Adw.ExpanderRow({...rest, show_enable_switch: true}), 'enable_expansion')(props);
                // Turning the feature on unfolds its options; a feature that is already on starts folded.
                row.expanded = false;
                return row;
            },
            GosSpinRow: keyed(({range, ...props}) => {
                const [min, max, step] = String(range).split(' ').map(Number);
                return assign(Adw.SpinRow.new_with_range(min, max, step), props);
            }, 'value'),
            GosComboRow: keyed(({choices, ...props}) =>
                new Adw.ComboRow({...props, model: Gtk.StringList.new(String(choices).split('|'))}), 'selected'),
            GosSections: function (props: Props) {
                const stack: any = new Adw.ViewStack({enable_transitions: true, ...props});
                // A page given to a view stack has no title of its own there.
                stack.add = (page: Adw.PreferencesPage) => {
                    widenPage(page);
                    stack.add_titled(page, null, page.title);
                };
                return stack;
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
            GosPreviewPicture: function (props: Props) {
                return new Gtk.Picture({width_request: 96, height_request: 64, can_shrink: true,
                    content_fit: Gtk.ContentFit.CONTAIN, ...props});
            },
            GosScrolledList: function (props: Props) {
                return new Gtk.ScrolledWindow({min_content_height: 220, max_content_height: 500, propagate_natural_height: true,
                    hscrollbar_policy: Gtk.PolicyType.NEVER, ...props});
            },
            GosChoiceRow: function ({choices, ...props}: Props) {
                return new Adw.ComboRow(choices ? {...props, model: Gtk.StringList.new(String(choices).split('|'))} : props);
            },
            GosDropDown: function ({choices, ...props}: Props) {
                return new Gtk.DropDown({valign: Gtk.Align.CENTER, ...props, ...(choices ? {model: stringList(String(choices).split('|'))} : {})});
            },
        } as any,
    });
}

/** A Gtk.StringList for a `[model]` binding. */
export const stringList = (items: readonly string[]) => Gtk.StringList.new([...items]);
