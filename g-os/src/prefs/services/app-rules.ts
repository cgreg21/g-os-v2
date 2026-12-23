import Adw from 'gi://Adw';
import {effect} from 'gnome-extension-framework/runtime';
import {APP_RULES, isUseful, newRule, readRules, withRule, type AppRule} from '../../common/models/app-rules.ts';
import type {PrefsModel} from '../models/model.ts';
import {AppChooser} from '../components/app-chooser.ts';
import {AppRuleForm} from '../components/app-rule-form.ts';
import {installedApp} from './installed-apps.ts';
import {FORM_WIDTH} from './page-width.ts';
import {workspacesOf} from './workspaces.ts';

export const rulesOf = (m: PrefsModel): AppRule[] => readRules(m.s[APP_RULES]);

const write = (m: PrefsModel, rules: readonly AppRule[]): void => {
    m.s[APP_RULES] = JSON.stringify(rules);
};

/** Picks an application, then opens its rule: a new one, or the one it has. */
export function addRule(m: PrefsModel): void {
    const list = m.mount(AppChooser, {});
    list.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: 'Pour quelle application ?', extra_child: list.view.node, close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    let picked = '';
    list.instance.pick.subscribe(app => {
        picked = app;
        dialog.close();
    });
    dialog.connect('closed', () => {
        list.destroy();
        if (picked) editRule(m, picked);
    });
    dialog.present(m.window);
}

export function editRule(m: PrefsModel, app: string): void {
    const existing = rulesOf(m).find(rule => rule.app === app);
    const form = m.mount(AppRuleForm, {rule: existing ?? newRule(app), named: workspacesOf(m)});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: installedApp(app).name, extra_child: form.view.node, close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', existing ? 'Enregistrer' : 'Ajouter');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', isUseful(form.instance.value.get())));
    dialog.connect('response', (_dialog, response) => {
        if (response === 'save') write(m, withRule(rulesOf(m), form.instance.value.get()));
    });
    dialog.connect('closed', () => {
        stop();
        form.destroy();
    });
    dialog.present(m.window);
}

/** Removes a rule; "Annuler" puts it back in its place. */
export function removeRule(m: PrefsModel, app: string): void {
    const before = rulesOf(m);
    write(m, before.filter(rule => rule.app !== app));
    m.notify(`Règle supprimée : ${installedApp(app).name}`, () => write(m, before));
}
