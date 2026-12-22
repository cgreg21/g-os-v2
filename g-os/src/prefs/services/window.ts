import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import {PrefsModel} from '../models/model.ts';
import {WidgetManagerModel, type Target} from '../models/widget-manager-model.ts';
import {createMount} from './views.ts';
import {installSidebar} from './sidebar.ts';
import {DockLook} from '../components/dock-look.ts';
import {DockBehavior} from '../components/dock-behavior.ts';
import {DockContent} from '../components/dock-content.ts';
import {PanelLook} from '../components/panel-look.ts';
import {PanelItems} from '../components/panel-items.ts';
import {PanelIcons} from '../components/panel-icons.ts';
import {DesktopPage} from '../components/desktop-page.ts';
import {WidgetList} from '../components/widget-list.ts';
import {FoldersPage} from '../components/folders-page.ts';
import {SystemPage} from '../components/system-page.ts';

const SURFACES: readonly Target[] = ['desktop', 'dock', 'topbar'];

/** The pages of the sidebar and the components of their sections (one Adw.PreferencesPage each), with their inputs if any. */
const PAGES = [
    {name: 'dock', title: 'Dock', icon: 'preferences-desktop-display-symbolic', needsDock: true, sections: [DockLook, DockBehavior, DockContent]},
    {name: 'panel', title: 'Barre supérieure', icon: 'view-more-symbolic', sections: [PanelLook, PanelItems, PanelIcons]},
    {name: 'desktop', title: 'Bureau', icon: 'preferences-desktop-wallpaper-symbolic', sections: [DesktopPage]},
    {name: 'widgets', title: 'Widgets', icon: 'view-grid-symbolic', sections: SURFACES.map(target => ({type: WidgetList, target}))},
    {name: 'folders', title: 'Dossiers', icon: 'folder-symbolic', needsDock: true, sections: [FoldersPage]},
    {name: 'system', title: 'Système', icon: 'preferences-system-symbolic', sections: [SystemPage]},
];

/** Fills the preferences window with the pages; returns the model (closed with the window). */
export function fillPreferences(window: Adw.PreferencesWindow, settings: Gio.Settings, path: string): PrefsModel {
    const model = new PrefsModel(window, settings, path);
    model.mount = createMount(model);
    model.widgets = new WidgetManagerModel(settings, path);
    model.connect('changed::widget-catalog-revision', () => model.widgets.reload());
    const lists = new Map<Target, WidgetList>();
    const open = installSidebar(model, PAGES.map(({sections, ...page}) => ({...page, sections: sections.map(section => {
        const {type, ...inputs} = 'type' in section ? section : {type: section};
        const {view, instance} = model.mount(type as any, {m: model, ...inputs});
        if (instance instanceof WidgetList) lists.set(instance.target(), instance);
        (instance as {attach?: (node: unknown) => void}).attach?.(view.node);
        return view.node as Adw.PreferencesPage;
    })})));
    model.showWidgets = (target, monitor = null, instance = null) => {
        window.visible_dialog?.close();
        open('widgets', SURFACES.indexOf(target));
        lists.get(target)?.open(monitor, instance);
    };
    window.connect('close-request', () => {
        model.close();
        return false;
    });
    return model;
}
