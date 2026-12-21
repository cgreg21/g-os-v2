import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import {PrefsModel, type WidgetTarget} from '../models/model.ts';
import {createMount} from './views.ts';
import {installSidebar} from './sidebar.ts';
import {DockPage} from '../components/dock-page.ts';
import {PanelPage} from '../components/panel-page.ts';
import {DesktopPage} from '../components/desktop-page.ts';
import {WidgetsPage} from '../components/widgets-page.ts';
import {FoldersPage} from '../components/folders-page.ts';
import {SystemPage} from '../components/system-page.ts';

/** One component per page (pages/*-page.gtpl). */
const PAGES = [DockPage, PanelPage, DesktopPage, WidgetsPage, FoldersPage, SystemPage] as const;

/** Fills the preferences window with the pages; returns the model (closed with the window). */
export function fillPreferences(window: Adw.PreferencesWindow, settings: Gio.Settings, path: string,
    openWidgetManager: (target: WidgetTarget, monitor?: string | null) => void): PrefsModel {
    const model = new PrefsModel(window, settings, path, openWidgetManager);
    model.mount = createMount(model);
    const nodes: Adw.PreferencesPage[] = [];
    for (const type of PAGES) {
        const page = model.mount(type as any, {m: model});
        model.onClose(() => page.destroy());
        nodes.push(page.view.node as Adw.PreferencesPage);
        (page.instance as {attach?: (node: unknown) => void}).attach?.(page.view.node);
    }
    installSidebar(window, nodes);
    window.connect('close-request', () => {
        model.close();
        return false;
    });
    return model;
}
