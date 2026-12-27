// GTK smoke test of the tools page and of the light and dark styles: the times, the texts ready to paste, what depends on what.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {fillPreferences} = await import(`file://${extension}/prefs/services/window.js`);
const source = Gio.SettingsSchemaSource.new_from_directory(`${extension}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
const settings = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.g-os-2', false)});

let failures = 0;
const check = (condition, message) => {
    print(`${condition ? 'ok' : 'ÉCHEC'} - ${message}`);
    if (!condition)
        failures += 1;
};
const descendants = widget => {
    const all = [];
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling())
        all.push(child, ...(child instanceof Gtk.ListBase ? [] : descendants(child)));
    return all;
};
const flush = () => {
    while (GLib.MainContext.default().iteration(false)) {}
};

Adw.init();
const window = new Adw.PreferencesWindow({default_width: 1100, default_height: 1500});
// Views that are already chosen: opening the window must show them, and leave them as they are.
const [stored, uri] = [new GLib.Variant('a{si}', {'file:///tmp': 4, 'smart:recent': 2}), 'file:///tmp'];
settings.set_int('dock-folder-view', 3);
settings.set_strv('dock-folders', [uri]);
settings.set_value('dock-folder-views', stored);
fillPreferences(window, settings, extension);
window.present();
flush();
const page = name => descendants(window).find(child => child instanceof Adw.PreferencesPage && child.name === name);
const row = (parent, title) => descendants(parent).find(child => child instanceof Adw.PreferencesRow && child.title === title);
const button = (parent, tooltip) => descendants(parent).find(child => child instanceof Gtk.Button && child.tooltip_text === tooltip);
const type = (entry, text) => {
    entry.text = text;
    entry.emit('apply');
    flush();
};
const [tools, desktop] = [page('tools-page'), page('desktop-page')];

const start = row(tools, 'Début');
check(start.text === '09:00' && !start.sensitive, 'une heure est écrite en clair, et grisée sans horaire');
settings.set_boolean('concentration-scheduled', true);
flush();
check(start.sensitive, 'l’horaire activé rend ses heures modifiables');
type(start, '8h15');
check(settings.get_int('concentration-from') === 495 && start.text === '08:15', `une heure tapée est enregistrée (${start.text})`);
type(start, 'midi');
check(settings.get_int('concentration-from') === 495 && start.has_css_class('error'), 'un autre texte est refusé, en rouge');
type(start, '10:00');
check(settings.get_int('concentration-from') === 600 && !start.has_css_class('error'), 'une heure corrigée est acceptée');

const folders = page('folders-page');
const views = row(folders, 'Affichage par défaut');
check(views.model.get_n_items() === 9, `les dossiers du Dock ont ${views.model.get_n_items()} vues`);
check(views.selected === 3 && row(folders, 'tmp').selected === 5 && settings.get_int('dock-folder-view') === 3
    && settings.get_value('dock-folder-views').equal(stored), 'l’ouverture garde les vues déjà choisies');
check(descendants(row(folders, 'Fichiers récemment ouverts')).find(child => child instanceof Gtk.DropDown)?.selected === 3, 'une pile automatique montre sa vue');
views.selected = 2;
flush();
check(settings.get_int('dock-folder-view') === 2, 'la vue en liste se choisit par défaut');
check(row(row(folders, 'Options : Liste'), 'Largeur (px)')?.value === 420 && !row(row(folders, 'Options : Pile'), 'Largeur (px)'), 'chaque vue a ses propres options');
settings.reset('dock-folder-view');
flush();

check(row(desktop, 'Ville') && !row(desktop, 'Sombre à partir de'), 'le soleil demande une ville');
settings.set_int('theme-auto-mode', 1);
flush();
check(!row(desktop, 'Ville') && row(desktop, 'Sombre à partir de')?.text === '20:00' && row(desktop, 'Clair à partir de')?.text === '07:00',
    'les heures fixes remplacent la ville');
const [light, dark] = ['clair', 'sombre'].map(style => row(desktop, `Fond d’écran du style ${style}`));
check(light && dark && light.sensitive, 'chaque style a son fond d’écran');
settings.set_boolean('wallpaper-enabled', true);
flush();
check(!light.sensitive && light.subtitle.startsWith('Choisi par'), 'les fonds tournants les remplacent');

const snippets = () => JSON.parse(settings.get_string('clipboard-snippets'));
const alert = () => descendants(window).find(child => child instanceof Adw.AlertDialog);
/** Fills the form of a text and answers, then waits for the end of the closing animation. */
const answer = (title, text, response) => {
    const dialog = alert();
    row(dialog, 'Nom (facultatif)').text = title;
    descendants(dialog).find(child => child instanceof Gtk.TextView).buffer.text = text;
    flush();
    const allowed = dialog.get_response_enabled('save');
    dialog.emit('response', response);
    dialog.force_close();
    for (let tries = 0; tries < 100 && alert(); tries++) {
        GLib.usleep(20000);
        flush();
    }
    return allowed;
};
check(row(tools, 'Aucun texte') !== undefined, 'aucun texte au départ');
button(tools, 'Écrire un texte').emit('clicked');
flush();
check(!answer('', '  ', 'cancel') && snippets().length === 0, 'un texte vide ne peut pas être ajouté');
button(tools, 'Écrire un texte').emit('clicked');
flush();
check(answer('Signature', 'Cordialement,\nAda <A&B>', 'save'), 'un texte écrit peut l’être');
check(snippets()[0]?.text === 'Cordialement,\nAda <A&B>' && row(tools, 'Signature')?.subtitle === 'Cordialement,', 'il est enregistré avec ses lignes, et listé');
button(tools, 'Modifier ce texte').emit('clicked');
flush();
answer('', 'A & B', 'save');
check(snippets().length === 1 && row(tools, 'A & B') !== undefined, 'le modifier le remplace');
button(tools, 'Supprimer ce texte').emit('clicked');
flush();
check(snippets().length === 0 && row(tools, 'Aucun texte') !== undefined, 'le supprimer vide la liste');

const rules = () => JSON.parse(settings.get_string('app-rules'));
const closed = dialog => {
    for (let tries = 0; tries < 100 && alert() === dialog; tries++) {
        GLib.usleep(20000);
        flush();
    }
};
check(row(tools, 'Aucune règle') !== undefined, 'aucune règle au départ');
button(tools, 'Ajouter une règle').emit('clicked');
flush();
const chooser = alert();
const first = descendants(chooser).find(child => child instanceof Gtk.Button && child.has_css_class('flat') && child.get_ancestor(Gtk.ScrolledWindow));
const appName = first.tooltip_text;
first.emit('clicked');
closed(chooser);
const form = alert();
check(form?.heading === appName && !form.get_response_enabled('save'), `l’application choisie ouvre sa règle, encore vide (${form?.heading})`);
row(form, 'Quand elle est').selected = 2;
row(form, 'Empêcher la mise en veille').active = true;
row(form, 'Espace de travail').selected = 2;
row(form, 'Volume').selected = 5;
flush();
check(form.get_response_enabled('save'), 'une règle qui fait quelque chose peut être ajoutée');
form.emit('response', 'save');
form.force_close();
closed(form);
const [added] = rules();
check(added?.moment === 2 && added.awake && !added.concentration && added.workspace === 2 && added.volume === 40, `elle est enregistrée (${JSON.stringify(added)})`);
check(row(tools, appName)?.subtitle === 'Quand elle est en plein écran : pas de veille · Espace 2 · Volume 40 %', `et décrite (${row(tools, appName)?.subtitle})`);
button(tools, 'Modifier cette règle').emit('clicked');
flush();
const again = alert();
check(row(again, 'Quand elle est').selected === 2 && row(again, 'Volume').selected === 5, 'la modifier montre ses choix');
row(again, 'Volume').selected = 0;
flush();
again.emit('response', 'save');
again.force_close();
closed(again);
check(rules().length === 1 && rules()[0].volume === -1, 'le volume peut être rendu');
button(tools, 'Supprimer cette règle').emit('clicked');
flush();
check(rules().length === 0 && row(tools, 'Aucune règle') !== undefined, 'la supprimer vide la liste');

const handy = row(tools, 'Application');
const keep = row(tools, 'Ranger la fenêtre quand elle perd le focus');
check(handy.subtitle === 'Aucune' && !keep.sensitive && !button(handy, 'Ne plus utiliser').sensitive, 'sans application sous la main, le reste est grisé');
descendants(handy).find(child => child instanceof Gtk.Button && child.label === 'Choisir…').emit('clicked');
flush();
const apps = alert();
const choice = descendants(apps).find(child => child instanceof Gtk.Button && child.has_css_class('flat') && child.get_ancestor(Gtk.ScrolledWindow));
const chosen = choice.tooltip_text;
choice.emit('clicked');
closed(apps);
check(settings.get_string('handy-window-app').endsWith('.desktop') && handy.subtitle === chosen && keep.sensitive, `l’application choisie est retenue (${handy.subtitle})`);
button(handy, 'Ne plus utiliser').emit('clicked');
flush();
check(settings.get_string('handy-window-app') === '' && handy.subtitle === 'Aucune', 'elle peut être retirée');

const system = page('system-page');
const named = () => JSON.parse(settings.get_string('workspace-names'));
/** Fills the form of a workspace, and adds or saves it. */
const nameSpace = (text, ownApps) => {
    flush();
    const dialog = alert();
    check(text !== '' && dialog !== undefined, `le formulaire s’ouvre (${text})`);
    const before = dialog.get_response_enabled('save');
    row(dialog, 'Nom').text = text;
    if (ownApps !== undefined) row(dialog, 'Applications du Dock propres à cet espace').active = ownApps;
    flush();
    dialog.emit('response', 'save');
    dialog.force_close();
    closed(dialog);
    return before;
};
for (const [index, text] of ['Travail', '  Perso  ', 'Jeux'].entries()) {
    button(system, 'Nommer un espace').emit('clicked');
    const allowed = nameSpace(text);
    check(!allowed && named().length === index + 1, 'un espace sans nom ne peut pas être ajouté');
}
check(named().map(({name}) => name).join() === 'Travail,Perso,Jeux' && row(system, 'Perso')?.subtitle === 'Espace 2', 'les espaces sont nommés dans l’ordre');
const layout = (name, workspace) => ({name, workspace, auto: [], startup: false, screens: ['a'],
    windows: [{app: 'x.desktop', title: '', screen: 0, maximized: false, zone: null, frame: {x: 0, y: 0, width: 1, height: 1}}]});
const numbers = () => [JSON.parse(settings.get_string('app-rules')), JSON.parse(settings.get_string('tiling-saved-layouts')),
    Object.values(JSON.parse(settings.get_string('window-memory-places')))].map(list => list.map(({workspace}) => workspace).join('')).join();
settings.set_string('app-rules', JSON.stringify([1, 2, 3, 4].map(workspace => ({app: `${workspace}.desktop`, moment: 0, concentration: false, awake: false, workspace, volume: -1}))));
settings.set_string('tiling-saved-layouts', JSON.stringify([layout('a', 0), layout('b', 2)]));
settings.set_string('window-memory-places', JSON.stringify({x: {screen: '', workspace: 3, maximized: false, zone: null, frame: null}}));
button(row(system, 'Jeux'), 'Placer avant ; ses fenêtres et ses règles suivent').emit('clicked');
flush();
check(numbers() === '1324,03,2', `les règles, les dispositions et les places suivent leur espace (${numbers()})`);
check(named().map(({id}) => id).join() === '1,3,2' && row(system, 'Jeux').subtitle === 'Espace 2', 'un espace peut passer avant');
check(!button(row(system, 'Travail'), 'Placer avant ; ses fenêtres et ses règles suivent').sensitive, 'le premier ne peut pas');
button(row(system, 'Jeux'), 'Modifier cet espace').emit('clicked');
check(nameSpace('Loisirs') && named()[1].name === 'Loisirs' && named()[1].id === 3, 'le renommer garde sa place');
const loisirs = () => {
    button(row(system, 'Loisirs'), 'Modifier cet espace').emit('clicked');
    return named()[1];
};
check(loisirs().apps === null && nameSpace('Loisirs', true) && Array.isArray(named()[1].apps) && row(system, 'Loisirs').subtitle === 'Espace 2 · Son propre Dock',
    `un espace peut avoir ses applications (${JSON.stringify(named()[1].apps)})`);
settings.set_string('workspace-names', JSON.stringify(named().map(one => one.id === 3 ? {...one, apps: ['x.desktop'], picture: 'file:///absent.png'} : one)));
loisirs();
check(nameSpace('Loisirs') && named()[1].apps.join() === 'x.desktop' && named()[1].picture === 'file:///absent.png' &&
    row(system, 'Loisirs').subtitle === 'Espace 2 · Son propre Dock · Son fond d’écran', `le modifier garde ses applications et son fond (${row(system, 'Loisirs').subtitle})`);
loisirs();
flush();
check(row(alert(), 'Fond d’écran').subtitle === 'absent.png', 'le formulaire nomme son fond');
button(alert(), 'Remettre le fond d’écran ordinaire').emit('clicked');
flush();
check(row(alert(), 'Fond d’écran').subtitle === 'Celui des autres espaces', 'il peut reprendre le fond ordinaire');
check(nameSpace('Loisirs', false) && named()[1].apps === null && named()[1].picture === '' && row(system, 'Loisirs').subtitle === 'Espace 2', 'il peut revenir au Dock ordinaire');
button(row(system, 'Travail'), 'Retirer ce nom ; ses fenêtres restent ouvertes').emit('clicked');
flush();
check(named().length === 2 && row(system, 'Loisirs').subtitle === 'Espace 1', 'le retirer avance les suivants');
check(numbers() === '3214,02,1', `et celles d’un nom retiré gardent leur espace (${numbers()})`);
settings.reset('tiling-saved-layouts');
settings.reset('window-memory-places');
settings.set_string('app-rules', JSON.stringify([{app: 'x.desktop', moment: 0, concentration: false, awake: false, workspace: 2, volume: -1}]));
flush();
check(row(tools, 'x')?.subtitle === 'Espace 2 : Perso', `une règle montre le nom de l’espace (${row(tools, 'x')?.subtitle})`);
settings.reset('app-rules');
settings.reset('workspace-names');
flush();
check(row(system, 'Aucun espace nommé') !== undefined, 'sans nom, la liste le dit');

const ignored = row(system, 'Applications à ignorer');
settings.set_strv('window-memory-ignored', ['org.essai.Absente.desktop']);
flush();
check(ignored.subtitle === 'org.essai.Absente', 'une application désinstallée reste nommée');
const choose = tick => {
    descendants(ignored).find(child => child instanceof Gtk.Button && child.label === 'Choisir…').emit('clicked');
    flush();
    const box = descendants(alert()).find(child => child instanceof Gtk.CheckButton);
    box.active = tick;
    alert().emit('response', 'save');
    alert().force_close();
    for (let tries = 0; tries < 100 && alert(); tries++) {
        GLib.usleep(20000);
        flush();
    }
    return box.label;
};
const name = choose(true);
check(settings.get_strv('window-memory-ignored').length === 2 && ignored.subtitle.includes(name), `l’application cochée est ignorée (${ignored.subtitle})`);
choose(false);
check(settings.get_strv('window-memory-ignored').length === 1, 'la décocher la rend');
const blurred = row(system, 'Flou derrière les applications');
const opacity = row(system, 'Opacité des fenêtres');
check(!opacity.sensitive, 'sans flou, ses réglages sont grisés');
settings.set_boolean('app-blur', true);
settings.set_strv('app-blur-ignored', ['org.essai.Video.desktop']);
flush();
const spared = descendants(blurred).find(child => child instanceof Adw.PreferencesRow && child.title === 'Applications à ignorer');
check(opacity.sensitive && spared.subtitle === 'org.essai.Video' && ignored.subtitle === 'org.essai.Absente', 'le flou a sa propre liste d’applications');
opacity.value = 70;
check(settings.get_int('app-blur-opacity') === 70, 'l’opacité est enregistrée');
const [pane, paneOpacity] = ['Fond en verre liquide', 'Opacité du fond en verre'].map(title => row(system, title));
check(!pane.sensitive && !paneOpacity.sensitive, 'le fond en verre demande le verre liquide');
settings.set_boolean('glass-liquid', true);
check(pane.sensitive && pane.active && paneOpacity.sensitive && paneOpacity.value === 70, 'il est alors actif, à 70 %');
pane.active = false;
check(!settings.get_boolean('app-blur-liquid') && !paneOpacity.sensitive, 'sans lui, son opacité est grisée');
for (const key of ['app-blur', 'app-blur-ignored', 'app-blur-opacity', 'app-blur-liquid', 'glass-liquid']) settings.reset(key);
const [dim, bubble] = ['Luminosité du fond', 'Position de la bulle'].map(title => row(system, title));
check(dim.sensitive && dim.value === 60 && bubble.sensitive && bubble.selected === 7, 'le fond flouté et la bulle sont réglables, la bulle en bas');
dim.value = 40;
bubble.selected = 2;
settings.set_boolean('overview-blur', false);
settings.set_boolean('osd-custom', false);
flush();
check(settings.get_int('overview-blur-brightness') === 40 && settings.get_int('osd-position') === 2, 'leurs réglages sont enregistrés');
check(!dim.sensitive && !bubble.sensitive && !row(system, 'Afficher le pourcentage').sensitive, 'coupés, leurs réglages sont grisés');
for (const key of ['overview-blur', 'overview-blur-brightness', 'osd-custom', 'osd-position']) settings.reset(key);
const folderBlur = row(system, 'Intensité du flou des dossiers');
check(folderBlur.sensitive && folderBlur.value === 30, 'le flou des dossiers d’applications est réglable');
settings.set_boolean('app-folder-blur', false);
flush();
check(!folderBlur.sensitive, 'coupé, son intensité est grisée');
settings.reset('app-folder-blur');
const dialogBlur = row(system, 'Intensité du flou des dialogues');
check(dialogBlur.sensitive && dialogBlur.value === 24, 'le flou derrière les boîtes de dialogue est réglable');
settings.set_boolean('dialog-blur', false);
flush();
check(!dialogBlur.sensitive, 'coupé, son intensité est grisée');
settings.reset('dialog-blur');
const bend = row(system, 'Déformation (%)');
check(!bend.sensitive && !row(system, 'Flou du centre (%)').sensitive && !row(system, 'Reflet (%)').sensitive && !row(system, 'Largeur du bord (px)').sensitive, 'le verre liquide est coupé au départ');
settings.set_boolean('glass-liquid', true);
flush();
bend.value = 80;
flush();
check(bend.sensitive && settings.get_int('glass-liquid-strength') === 80, 'sa déformation se règle');
for (const key of ['glass-liquid', 'glass-liquid-strength']) settings.reset(key);
for (const [key, place] of [['panel', 'de la barre'], ['dock', 'du Dock']]) {
  const page = descendants(window).find(child => child instanceof Adw.PreferencesPage && row(child, `Étendue au-delà ${place} (px)`));
  const [reach, strength] = [row(page, `Étendue au-delà ${place} (px)`), row(page, 'Intensité au bord de l’écran')];
  check(!reach.sensitive && !strength.sensitive && row(page, 'Flou progressif'), `le flou progressif ${place} est coupé au départ`);
  settings.set_boolean(`${key}-fade-blur`, true);
  flush();
  reach.value = 120;
  strength.value = 40;
  flush();
  check(reach.sensitive && settings.get_int(`${key}-fade-blur-reach`) === 120 && settings.get_int(`${key}-fade-blur-radius`) === 40, `son étendue et son intensité se règlent ${place}`);
  for (const name of ['', '-reach', '-radius']) settings.reset(`${key}-fade-blur${name}`);
}
const correction = row(system, 'Corriger le sens');
correction.selected = 2;
check(correction.sensitive && settings.get_int('auto-rotate-correction') === 2, 'le sens de la rotation automatique se corrige');
settings.set_boolean('auto-rotate', false);
flush();
check(!correction.sensitive, 'sans rotation automatique, sa correction est grisée');
for (const key of ['auto-rotate', 'auto-rotate-correction']) settings.reset(key);
const external = row(system, 'Régler leur luminosité');
external.active = false;
check(external.subtitle.includes(GLib.find_program_in_path('ddcutil') ? 'DDC/CI' : 'dnf install ddcutil') && !settings.get_boolean('external-brightness'), 'les écrans externes ont leur réglage, qui dit ce qu’il faut');
settings.reset('external-brightness');
const pileNames = descendants(window).find(child => child.title === 'Ombre sous les textes' && child.subtitle?.includes('piles'));
pileNames.active = false;
check(!settings.get_boolean('dock-text-shadow'), 'l’ombre des noms des piles se coupe');
settings.reset('dock-text-shadow');
for (const [title, key] of [['Progression des copies', 'dock-file-progress'], ['« Ajouter au Dock » dans Fichiers', 'dock-files-menu'], ['Piles intelligentes', 'widget-stack-calls']]) {
    const feature = row(window, title);
    check(feature?.active && feature.subtitle.length > 0, `« ${title} » est proposé, et actif`);
    feature.active = false;
    check(!settings.get_boolean(key), `« ${title} » se coupe`);
    settings.reset(key);
}
const quality = row(system, 'Qualité des flous');
check(quality.selected === 1, 'la qualité des flous est équilibrée au départ');
quality.selected = 0;
check(settings.get_int('blur-quality') === 0, 'elle se baisse pour tous les flous à la fois');
settings.reset('blur-quality');
const tint = row(system, 'Teinte du verre'), strength = row(system, 'Force de la teinte (%)');
check(tint.selected === 0 && !strength.sensitive && !row(system, 'Couleur de la teinte'), 'les flous n’ont pas de teinte au départ');
tint.selected = 1;
flush();
check(settings.get_int('glass-tint') === 1 && strength.sensitive && row(system, 'Couleur de la teinte'), 'une teinte choisie montre sa couleur et sa force');
tint.selected = 3;
flush();
check(!row(system, 'Couleur de la teinte') && strength.sensitive, 'celle du fond d’écran n’a que sa force');
const grain = row(system, 'Grain (%)');
grain.value = 500;
check(settings.get_int('glass-grain') === 500, 'le grain se règle');
for (const key of ['glass-tint', 'glass-grain']) settings.reset(key);
const saving = row(system, 'Couper les flous');
check(saving.selected === 1, 'les flous se coupent en économie d’énergie');
saving.selected = 2;
check(settings.get_int('light-effects') === 2, 'ou aussi sur batterie');
settings.reset('light-effects');
const games = row(system, 'Alléger g-os pendant un jeu');
check(games.active, 'g-os s’allège pendant un jeu');
games.active = false;
check(!settings.get_boolean('game-mode-light'), 'sauf si on le refuse');
settings.reset('game-mode-light');
const [living, ampleur, rate] = ['Donner vie au fond d’écran', 'Ampleur du mouvement (%)', 'Fluidité'].map(title => row(desktop, title));
check(!ampleur.sensitive && rate.selected === 1, 'le fond d’écran animé est coupé au départ, et équilibré');
settings.set_boolean('wallpaper-live', true);
rate.selected = 0;
check(living && ampleur.sensitive && settings.get_int('wallpaper-live-rate') === 0, 'il se règle une fois activé');
for (const key of ['wallpaper-live', 'wallpaper-live-rate']) settings.reset(key);
const items = page('panel-items'), [read, hide, compose] = ['Lire les menus des fenêtres', 'Masquer le menu dans la fenêtre', 'Composer un menu pour les autres'].map(title => row(items, title));
check([read, hide, compose].every(option => option.active && option.sensitive), 'le menu global lit, masque et compose les menus au départ');
read.active = false;
flush();
check(!settings.get_boolean('global-menu-read-windows') && !hide.sensitive && compose.sensitive, 'un menu qui n’est plus lu n’est plus masqué');
settings.set_boolean('global-menu-enabled', false);
flush();
check(!read.sensitive && !compose.sensitive, 'sans menu global, ses options sont grisées');
for (const key of ['global-menu-enabled', 'global-menu-read-windows']) settings.reset(key);
settings.set_boolean('window-memory', false);
flush();
check(!ignored.sensitive, 'sans la mémoire des fenêtres, la liste est grisée');

for (let tries = 0; tries < 100 && window.visible; tries++) {
    window.close();
    GLib.usleep(20000);
    flush();
}
check(!window.visible, 'la fenêtre se ferme');
System.exit(failures > 0 ? 1 : 0);
