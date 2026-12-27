import type Gtk from 'gi://Gtk';
import {ComponentRegistry, Injector, mountDecoratedComponent, type ComponentRef} from 'gnome-extension-framework/runtime';
import {createPrefsHost} from './host.ts';
import type {PrefsModel} from '../models/model.ts';
import {AppChecklist} from '../components/app-checklist.ts';
import {AppChooser} from '../components/app-chooser.ts';
import {AppRuleForm} from '../components/app-rule-form.ts';
import {BackgroundApps} from '../components/background-apps.ts';
import {ClockFormat} from '../components/clock-format.ts';
import {KeyboardLayouts} from '../components/keyboard-layouts.ts';
import {LauncherIcon} from '../components/launcher-icon.ts';
import {PanelCollapse} from '../components/panel-collapse.ts';
import {RemindersCloud} from '../components/reminders-cloud.ts';
import {ViewOptions} from '../components/view-options.ts';
import {WeatherLocation} from '../components/weather-location.ts';
import {WidgetPicture} from '../components/widget-picture.ts';
import {FormGroupView} from '../components/form-group.ts';
import {ConfigField} from '../components/config-field.ts';
import {ColorRow} from '../components/color-row.ts';
import {FontRow} from '../components/font-row.ts';
import {IconRow} from '../components/icon-row.ts';
import {ColorPicker} from '../components/color-picker.ts';
import {FontPicker} from '../components/font-picker.ts';
import {IconPicker} from '../components/icon-picker.ts';
import {LauncherList} from '../components/launcher-list.ts';
import {PictureChoice} from '../components/picture-choice.ts';
import {SearchList} from '../components/search-list.ts';
import {ShortcutRow} from '../components/shortcut-row.ts';
import {Swatch} from '../components/swatch.ts';
import {TimeRow} from '../components/time-row.ts';
import {TerminalThemePicker} from '../components/terminal-theme-picker.ts';
import {PREFS_MODEL} from './prefs-token.ts';

export type Mount = <Instance>(type: new (...args: any[]) => Instance, inputs: Record<string, unknown>,
    /** Shown at the `<ng-content />` of the component. */
    content?: Gtk.Widget) => ComponentRef<Instance, Gtk.Widget>;

/** The components that templates use by selector (`<g-os-launcher-icon>`…). */
const COMPONENTS: (new (...args: any[]) => object)[] = [
    AppChecklist, BackgroundApps, ClockFormat, KeyboardLayouts, LauncherIcon, PanelCollapse, RemindersCloud, ViewOptions, WeatherLocation, ConfigField, FormGroupView, WidgetPicture, ColorRow, FontRow, IconRow,
    ColorPicker, FontPicker, IconPicker, LauncherList, PictureChoice, SearchList, ShortcutRow, Swatch, TerminalThemePicker, TimeRow,
];

/** Mounts preferences components (pages and dialog contents) with the GTK host of the model. */
export function createMount(model: PrefsModel): Mount {
    const host = createPrefsHost(model);
    const injector = new Injector([{provide: PREFS_MODEL, useValue: model}]);
    /** The views still shown when the window closes: its pages, and a dialog left open. */
    const views = new Set<ComponentRef<any, any>>();
    model.onClose(() => {
        for (const view of [...views])
            view.destroy();
        injector.destroy();
    });
    const components = new ComponentRegistry<any>();
    for (const type of COMPONENTS)
        components.registerType(type, undefined, {components});
    return (type, inputs, content) => {
        const view = mountDecoratedComponent(type, injector, host as any, inputs, {components, ...(content ? {content} : {})}) as any;
        views.add(view);
        view.onDestroy(() => views.delete(view));
        return view;
    };
}
