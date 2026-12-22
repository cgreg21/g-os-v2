import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import {PrefsModel, type WidgetTarget} from '../models/model.ts';
import {createMount} from './views.ts';
import {installSidebar} from './sidebar.ts';
import {DockLook} from '../components/dock-look.ts';
import {DockBehavior} from '../components/dock-behavior.ts';
import {DockContent} from '../components/dock-content.ts';
import {PanelLook} from '../components/panel-look.ts';
import {PanelItems} from '../components/panel-items.ts';
import {PanelIcons} from '../components/panel-icons.ts';
import {DesktopPage} from '../components/desktop-page.ts';
import {WidgetsPage} from '../components/widgets-page.ts';
import {FoldersPage} from '../components/folders-page.ts';
import {SystemPage} from '../components/system-page.ts';

/** The pages of the sidebar and the components of their sections (one Adw.PreferencesPage each). */
const PAGES = [
    {name: 'dock', title: 'Dock', icon: 'preferences-desktop-display-symbolic', needsDock: true, sections: [DockLook, DockBehavior, DockContent]},
    {name: 'panel', title: 'Barre supérieure', icon: 'view-more-symbolic', sections: [PanelLook, PanelItems, PanelIcons]},
    {name: 'desktop', title: 'Bureau', icon: 'preferences-desktop-wallpaper-symbolic', sections: [DesktopPage]},
    {name: 'widgets', title: 'Widgets', icon: 'view-grid-symbolic', sections: [WidgetsPage]},
    {name: 'folders', title: 'Dossiers', icon: 'folder-symbolic', needsDock: true, sections: [FoldersPage]},
    {name: 'system', title: 'Système', icon: 'preferences-system-symbolic', sections: [SystemPage]},
];

/** Fills the preferences window with the pages; returns the model (closed with the window). */
export function fillPreferences(window: Adw.PreferencesWindow, settings: Gio.Settings, path: string,
    openWidgetManager: (target: WidgetTarget, monitor?: string | null) => void): PrefsModel {
    const model = new PrefsModel(window, settings, path, openWidgetManager);
    model.mount = createMount(model);
    installSidebar(model, PAGES.map(({sections, ...page}) => ({...page, sections: sections.map(type => {
        const {view, instance} = model.mount(type as any, {m: model});
        (instance as {attach?: (node: unknown) => void}).attach?.(view.node);
        return view.node as Adw.PreferencesPage;
    })})));
    window.connect('close-request', () => {
        model.close();
        return false;
    });
    return model;
}
