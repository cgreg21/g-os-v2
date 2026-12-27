import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { activateApp, lookupApp, openLocation } from '../../core/services/apps.ts';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { typeShortcut } from '../../core/services/typed-keys.ts';
import type { MediaService } from '../../media/services/media-service.ts';
import type { PanelDataService } from '../../panel/services/panel-data-service.ts';
import type { ScreenToolsService } from '../../screen-tools/services/screen-tools-service.ts';
import type { SearchService } from '../../search/services/search-service.ts';
import { readLayouts, SAVED_LAYOUTS } from '../../tiling/models/window-layouts.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import type { DeckButton } from '../models/protocol.ts';
import type { CompanionState } from './companion-state.ts';

interface Action {
  readonly id: string;
  readonly title: string;
  readonly icon: string;
  readonly run: () => void;
}

const ICON_SIZE = 128;

/** What a button of the deck can do, and the icons it is drawn with. */
export class CompanionActions {
  private readonly theme = new St.IconTheme();

  constructor(private readonly settings: SettingsService, private readonly media: MediaService, private readonly data: PanelDataService,
    private readonly desktop: DesktopToggleService, private readonly tools: ScreenToolsService, private readonly tiling: TilingService,
    private readonly search: SearchService) {}

  /** What the application offers when a button is made. */
  catalog(state: CompanionState): object {
    const apps = Shell.AppSystem.get_default().get_installed().filter((app) => app.should_show())
      .map((app) => ({ value: app.get_id()!, title: app.get_display_name() })).sort((a, b) => a.title.localeCompare(b.title));
    return { t: 'catalog', apps, actions: this.actions(state).map(({ id, title, icon }) => ({ value: id, title, icon })) };
  }

  run({ kind, value }: DeckButton, state: CompanionState): void {
    if (kind === 'app') activateApp(value);
    else if (kind === 'url') openLocation(value);
    else if (kind === 'keys') typeShortcut(value);
    else this.actions(state).find(({ id }) => id === value)?.run();
  }

  /** The file of an icon: `app:` and a desktop file, or `action:` and an action. Empty when there is none. */
  iconFile(name: string, state: CompanionState): string {
    const [, kind, value = ''] = /^(app|action):(.*)$/.exec(name) ?? [];
    const icon = kind === 'app' ? lookupApp(value)?.get_icon()
      : Gio.ThemedIcon.new(this.actions(state).find(({ id }) => id === value)?.icon ?? 'image-missing-symbolic');
    if (!icon) return '';
    if (icon instanceof Gio.FileIcon) return icon.get_file().get_path() ?? icon.get_file().get_uri();
    return this.theme.lookup_by_gicon(icon, ICON_SIZE, (kind === 'app' ? 0 : St.IconLookupFlags.FORCE_SYMBOLIC) as St.IconLookupFlags)?.get_filename() ?? '';
  }

  private actions(state: CompanionState): Action[] {
    const { media, desktop, tools, tiling, search, data } = this;
    const system = SystemActions.getDefault() as any;
    return [
      { id: 'media:playPause', title: 'Lecture / Pause', icon: 'media-playback-start-symbolic', run: () => media.action('playPause') },
      { id: 'media:previous', title: 'Piste précédente', icon: 'media-skip-backward-symbolic', run: () => media.action('previous') },
      { id: 'media:next', title: 'Piste suivante', icon: 'media-skip-forward-symbolic', run: () => media.action('next') },
      { id: 'audio:mute', title: 'Couper le son', icon: 'audio-volume-muted-symbolic', run: () => state.toggleMute() },
      { id: 'audio:down', title: 'Baisser le son', icon: 'audio-volume-low-symbolic', run: () => state.turnVolume(-0.05) },
      { id: 'audio:up', title: 'Monter le son', icon: 'audio-volume-high-symbolic', run: () => state.turnVolume(0.05) },
      { id: 'mode:dark', title: 'Mode sombre', icon: 'weather-clear-night-symbolic', run: () => state.toggleDark() },
      { id: 'mode:concentration', title: 'Concentration', icon: 'notifications-disabled-symbolic', run: () => state.toggleConcentration() },
      { id: 'desktop:show', title: 'Afficher le bureau', icon: 'user-desktop-symbolic', run: () => desktop.toggle() },
      { id: 'desktop:overview', title: 'Vue d’ensemble', icon: 'view-grid-symbolic', run: () => Main.overview.toggle() },
      { id: 'desktop:search', title: 'Recherche', icon: 'system-search-symbolic', run: () => search.toggle() },
      { id: 'screen:shot', title: 'Capture d’écran', icon: 'camera-photo-symbolic', run: () => system.activateAction('open-screenshot-ui') },
      { id: 'screen:color', title: 'Copier une couleur', icon: 'color-select-symbolic', run: () => tools.take('color') },
      { id: 'screen:text', title: 'Copier un texte à l’écran', icon: 'edit-copy-symbolic', run: () => tools.take('text') },
      ...[5, 10, 25].map((minutes) => ({ id: `timer:${minutes}`, title: `Minuteur ${minutes} min`, icon: 'alarm-symbolic', run: () => data.utility.startTimer(minutes) })),
      ...(tiling.enabled ? readLayouts(this.settings.string(SAVED_LAYOUTS)) : []).map((layout) => ({
        id: `layout:${layout.name}`, title: layout.name, icon: 'view-grid-symbolic', run: () => tiling.openLayout(layout) })),
      { id: 'session:lock', title: 'Verrouiller', icon: 'system-lock-screen-symbolic', run: () => system.activateAction('lock-screen') },
      { id: 'session:suspend', title: 'Mettre en veille', icon: 'media-playback-pause-symbolic', run: () => system.activateAction('suspend') },
    ];
  }
}
