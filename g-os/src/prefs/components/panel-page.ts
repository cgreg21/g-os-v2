import {Component, input} from 'gnome-extension-framework/runtime';
import {EXTRA_PANEL_INDICATORS} from '../../panel/models/indicator-types.ts';
import type {PrefsModel} from '../models/model.ts';

type GroupId = 'connectivity' | 'sound' | 'power' | 'notifications' | 'tools' | 'monitoring' | 'weather';

/** The group of each optional indicator of the top bar. */
const INDICATOR_GROUPS: Record<string, GroupId> = {
    microphone: 'sound', vpn: 'connectivity', dnd: 'notifications', caffeine: 'power', drives: 'connectivity', media: 'sound',
    'power-profile': 'power', system: 'monitoring', weather: 'weather', workspaces: 'tools', timer: 'tools', 'lock-keys': 'tools',
};

/** The top bar page: appearance, clock, buttons and indicators, collapsible icons, background apps. */
@Component({selector: 'g-os-panel-page', templateUrl: './panel-page.gtpl'})
export class PanelPage {
    readonly m = input.required<PrefsModel>();
    readonly blurNote = 'Le flou dynamique peut solliciter le processeur graphique.';
    /** The groups of buttons and indicators, with their own switches. */
    readonly groups: {id: GroupId; title: string; description: string; switches: {key: string; title: string}[]}[] = [
        {id: 'connectivity', title: 'Réseau et périphériques',
            description: 'Les indicateurs liés à une activité, comme le VPN, restent masqués au repos.', switches: [
                {key: 'panel-show-wifi', title: 'Afficher le bouton Wi-Fi'},
                {key: 'panel-show-bluetooth', title: 'Afficher le bouton Bluetooth'},
            ]},
        {id: 'sound', title: 'Son et médias', description: '', switches: [
            {key: 'panel-show-sound', title: 'Afficher le bouton Son'},
        ]},
        {id: 'power', title: 'Écran et énergie', description: '', switches: [
            {key: 'panel-show-brightness', title: 'Afficher le bouton de luminosité'},
            {key: 'panel-show-battery', title: 'Afficher le bouton Batterie'},
            {key: 'panel-show-battery-level', title: 'Afficher le pourcentage de batterie'},
            {key: 'panel-show-scale', title: 'Afficher le bouton d’échelle de l’écran'},
        ]},
        {id: 'notifications', title: 'Notifications', description: '', switches: [
            {key: 'notification-blur', title: 'Flouter l’arrière-plan des notifications'},
            {key: 'panel-show-notifications', title: 'Afficher le bouton de notifications'},
        ]},
        {id: 'tools', title: 'Productivité', description: 'Minuteur et Pomodoro, espaces de travail et état du clavier.', switches: [
            {key: 'panel-show-preferences', title: 'Afficher le bouton de préférences'},
        ]},
        {id: 'monitoring', title: 'Moniteur système', description: '', switches: []},
        {id: 'weather', title: 'Météo', description: '', switches: []},
    ];

    indicators(group: GroupId) {
        return EXTRA_PANEL_INDICATORS.filter(({id}) => INDICATOR_GROUPS[id] === group);
    }
}
