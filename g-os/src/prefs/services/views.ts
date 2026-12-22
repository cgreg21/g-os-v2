import type Gtk from 'gi://Gtk';
import {ComponentRegistry, Injector, mountDecoratedComponent, type ComponentRef} from 'gnome-extension-framework/runtime';
import {createPrefsHost} from './host.ts';
import type {PrefsModel} from '../models/model.ts';
import {BackgroundApps} from '../components/background-apps.ts';
import {ClockFormat} from '../components/clock-format.ts';
import {DetailsToggle} from '../components/details-toggle.ts';
import {LauncherIcon} from '../components/launcher-icon.ts';
import {PanelCollapse} from '../components/panel-collapse.ts';
import {ViewOptions} from '../components/view-options.ts';
import {WeatherLocation} from '../components/weather-location.ts';
import {ConfigField} from '../components/config-field.ts';
import {ColorRow} from '../components/color-row.ts';
import {FontRow} from '../components/font-row.ts';
import {IconRow} from '../components/icon-row.ts';

export type Mount = <Instance>(type: new (...args: any[]) => Instance, inputs: Record<string, unknown>,
    /** Shown at the `<ng-content />` of the component. */
    content?: Gtk.Widget) => ComponentRef<Instance, Gtk.Widget>;

/** The components that templates use by selector (`<g-os-launcher-icon>`…). */
const COMPONENTS: (new (...args: any[]) => object)[] = [
    BackgroundApps, ClockFormat, DetailsToggle, LauncherIcon, PanelCollapse, ViewOptions, WeatherLocation, ConfigField, ColorRow, FontRow, IconRow,
];

/** Mounts preferences components (pages and dialog contents) with the GTK host of the model. */
export function createMount(model: PrefsModel): Mount {
    const host = createPrefsHost(model);
    const injector = new Injector();
    model.onClose(() => injector.destroy());
    const components = new ComponentRegistry<any>();
    for (const type of COMPONENTS)
        components.registerType(type, undefined, {components});
    return (type, inputs, content) => mountDecoratedComponent(type, injector, host as any, inputs, {components, ...(content ? {content} : {})}) as any;
}
