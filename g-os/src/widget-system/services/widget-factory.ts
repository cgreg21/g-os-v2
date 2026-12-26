import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { effect, signal, untracked } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { LayoutService } from '../../core/services/layout-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { WidgetApiExtensions } from '../models/api-extensions.ts';
import type { WidgetCatalogService } from './catalog-service.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import { widgetConfiguration, withThemeCard, type WidgetInstance } from '../models/instances.ts';
import { ADAPTIVE, AS_CHOSEN, withoutChosenColors, type ColorMode } from '../models/adaptive-color.ts';
import { cardColor, cardStyle } from '../models/card-color.ts';
import { adaptColors } from './adaptive-colors.ts';
import { textGlass } from '../models/text-glass.ts';
import { frostTexts } from './text-glass.ts';
import { createWidgetApi } from './create-api.ts';
import { ViewScope } from '../models/view-scope.ts';
import { dockLength, type WidgetManifest } from '../models/contract.ts';
import { presenceOf, type Presence } from '../models/presence.ts';
import { CompactHost } from './compact-host.ts';
import { StandIn } from '../components/stand-in.ts';
import { createTopbarSurface } from '../components/topbar-surface.ts';
import { createWidgetError } from '../components/widget-error.ts';
import { accentColor, onAccentColor } from '../../common/services/accent-color.ts';

/** The icon of a widget that has none in its widget.json. */
const DEFAULT_ICON = 'application-x-addon-symbolic';

/** What a widget's `create` returned, with its actor typed as an St widget. */
export interface WidgetView {
  readonly actor: St.Widget & Record<string, any>;
  readonly dragHandle?: St.Widget;
  readonly update?: () => void;
  readonly destroy?: () => void;
  /** Draws the widget this many times larger, for a magnified Dock to shrink. Missing from a widget that draws itself there. */
  readonly zoom?: (zoom: number) => void;
  /** Tells what stands at the place of the widget, now and at each change, until the returned function is called. */
  onPresence(show: (presence: Presence) => void): () => void;
  /** Tells whether the widget asks to be seen, now and at each change, for as long as it lives. */
  onCalling(listener: (calling: boolean) => void): void;
  /** The icon that takes its place, `size` pixels large in a card. */
  createStandIn(size: number): St.Widget;
}

export interface ViewOptions {
  /** Dock screen, for the Dock and its detail panel. */
  readonly screen?: unknown;
  readonly iconSize?: number;
  readonly iconPadding?: number;
  readonly square?: boolean;
  /** Detail panel of a Dock widget. */
  readonly panel?: boolean;
  /** Closes the menu that holds the widget, when it opens something. */
  readonly launched?: () => void;
  /** Height of the top bar item a top bar widget fills, in pixels. */
  readonly barHeight?: number;
}

const card = (config: Readonly<Record<string, unknown>>) => {
  const { red, green, blue } = accentColor();
  return `${cardStyle(cardColor(config, [red, green, blue]))}${config.border === false ? ' border: none;' : ''}`;
};

/** Where the compact view of a widget goes: only a large widget turns with a vertical Dock. */
function compactHost(instance: WidgetInstance, manifest: WidgetManifest | undefined, { screen, iconSize = 48, square = false }: ViewOptions): CompactHost {
  const position = (screen as { position?: number } | undefined)?.position ?? 0;
  return new CompactHost({
    format: instance.target === 'desktop' ? null : instance.target === 'topbar' ? 'line' : square ? 'square' : 'large',
    iconSize, length: dockLength(manifest, square), angle: position === 0 || square ? 0 : position === 1 ? -90 : 90,
  });
}

/** Shows what g-os draws in place of the actor of the widget, which lives as long. */
function withCompact<T extends { actor: St.Widget }>(result: T, compact: CompactHost): T {
  const { actor } = compact;
  if (!actor) return result;
  actor.connect('destroy', () => result.actor.destroy());
  return { ...result, actor, zoom: (zoom: number) => compact.setZoom(zoom) };
}

/**
 * Creates widget views for the desktop and the Dock: builds the context and the api, calls the widget's
 * `create`, applies the card appearance, and shows an error card instead of failing. Destroying the view's
 * actor releases everything the view created.
 */
export class WidgetFactory implements Service {
  constructor(
    private readonly settings: SettingsService,
    private readonly clock: ClockService,
    private readonly catalog: WidgetCatalogService,
    private readonly instances: WidgetInstancesService,
    private readonly extensions: WidgetApiExtensions,
    private readonly layout: LayoutService,
  ) {}

  start(): void {}
  stop(): void {}

  /** Undefined while the widget's JavaScript module is loading: callers retry when `catalog.loaded` changes. */
  create(instance: WidgetInstance, monitor: Record<string, unknown>, options: ViewOptions = {}): WidgetView | undefined {
    const entry = this.catalog.entry(instance.widget);
    const create = this.catalog.creator(instance.widget);
    if (entry && !create && !entry.manifest.language) return undefined;
    const scope = new ViewScope((error) => this.instances.report(instance.id, error));
    const compact = compactHost(instance, entry?.manifest, options);
    const empty = signal(false);
    const calling = signal(false);
    let result: any;
    try {
      if (!entry || !create) throw new Error(`Widget non installé : ${instance.widget}`);
      if (!entry.manifest.targets.includes(instance.target)) throw new Error(`Widget indisponible pour cette surface : ${instance.widget}`);
      const fields = entry.manifest.configuration ?? [];
      const all = widgetConfiguration(fields, instance.config);
      // A widget that has a background of its own fills its place: a part of the desktop, or an icon of the Dock.
      const chosen = instance.target === 'desktop' || (instance.target === 'dock' && options.square) ? withThemeCard(entry.manifest, all) : all;
      const mode = chosen[ADAPTIVE] as ColorMode;
      const adaptive = instance.target === 'desktop' && !options.panel && mode !== AS_CHOSEN && this.extensions.has('backdrop');
      const config = adaptive ? withoutChosenColors(fields, chosen) : chosen;
      let actor: St.Widget | undefined;
      // The card has no animated background any more: widgets that report a level keep their static card.
      const api = createWidgetApi({ fs: this.catalog.fs, catalog: this.catalog, settings: this.settings, clock: this.clock, instances: this.instances, extensions: this.extensions },
        { instance, entry, config, screen: options.screen, compact, setDynamicLevel: () => undefined, setEmpty: (value) => empty.set(value),
          setCalling: (value) => calling.set(value), launched: () => options.launched?.() }, scope);
      result = create({ api, instance, monitor, target: instance.target, config, ...options, orientation: Clutter.Orientation } as any) as any;
      if (!result?.actor || typeof result.actor.add_child !== 'function') throw new Error('create(context) doit retourner {actor, destroy?}');
      result = withCompact(result, compact);
      if (instance.target === 'topbar') result = { ...result, actor: createTopbarSurface(result.actor) };
      actor = result.actor;
      const style = config['background-style'];
      result.actor.add_style_class_name(`g-os-widget-background-${style}`);
      result.actor.add_style_class_name(`g-os-widget-shadow-${config.shadow}`);
      result.actor.add_style_class_name(`g-os-widget-surface-${instance.target}`);
      for (const key of ['text-shadow', 'icon-shadow']) {
        if (config[key]) result.actor.add_style_class_name(`g-os-widget-${key}`);
      }
      result.actor.set_style(card(config));
      // The theme card takes the GNOME accent colour, and changes with it.
      if (style === 'theme') result.actor.connect('destroy', onAccentColor(() => actor?.set_style(card(config))));
      if (adaptive) adaptColors(result.actor, mode, config, scope, this.extensions.get('backdrop'));
      const glass = instance.target === 'desktop' && !options.panel ? textGlass(config, entry.manifest) : null;
      if (glass) frostTexts(result.actor, glass);
      this.instances.clearError(instance.id);
    } catch (error) {
      compact.actor?.destroy();
      this.instances.report(instance.id, error);
      empty.set(false);
      result = { actor: createWidgetError(`${instance.widget} : ${error instanceof Error ? error.message : String(error)}`) };
    }
    const view: WidgetView = {
      ...result,
      onPresence: (show) => {
        const following = effect(() => {
          const presence = presenceOf(empty.get(), this.layout.editing.get());
          untracked(() => show(presence));
        });
        const stop = () => following.destroy();
        view.actor.connect('destroy', stop);
        return stop;
      },
      onCalling: (listener) => {
        const following = effect(() => {
          const value = calling.get();
          untracked(() => listener(value));
        });
        view.actor.connect('destroy', () => following.destroy());
      },
      createStandIn: (size) => mountShellView(StandIn, {
        surface: instance.target, name: entry?.manifest.name ?? instance.widget, icon: entry?.manifest.icon ?? DEFAULT_ICON, size,
      }).view.node as St.Widget,
    };
    view.actor.widgetInstance = instance;
    view.actor.connect('destroy', () => {
      scope.dispose();
      try {
        view.destroy?.();
      } catch (error) {
        this.instances.report(instance.id, error);
      }
    });
    return view;
  }
}
