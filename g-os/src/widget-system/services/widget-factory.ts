import St from 'gi://St';
import Clutter from 'gi://Clutter';
import type { Service } from '../../app/service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { WidgetApiExtensions } from '../models/api-extensions.ts';
import type { WidgetCatalogService } from './catalog-service.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import { widgetConfiguration, type WidgetInstance } from '../models/instances.ts';
import { createWidgetApi } from './create-api.ts';
import { ViewScope } from '../models/view-scope.ts';
import { createTopbarSurface } from '../components/topbar-surface.ts';
import { createWidgetError } from '../components/widget-error.ts';
import { accentColor, onAccentColor } from '../../common/services/accent-color.ts';

/** What a widget's `create` returned, with its actor typed as an St widget. */
export interface WidgetView {
  readonly actor: St.Widget & Record<string, any>;
  readonly dragHandle?: St.Widget;
  readonly update?: () => void;
  readonly destroy?: () => void;
}

export interface ViewOptions {
  /** Dock screen, for the Dock and its detail panel. */
  readonly screen?: unknown;
  readonly iconSize?: number;
  readonly iconPadding?: number;
  readonly square?: boolean;
  /** Detail panel of a Dock widget. */
  readonly panel?: boolean;
  /** Height of the top bar item a top bar widget fills, in pixels. */
  readonly barHeight?: number;
}

export function widgetColor(value: unknown, strength = 1): string {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i.exec(typeof value === 'string' ? value : '');
  const channels = match ? match.slice(1, 4).map((channel) => Number.parseInt(channel, 16)) : [57, 120, 200];
  const alpha = (match?.[4] ? Number.parseInt(match[4], 16) / 255 : 1) * Math.max(0, Math.min(1, strength));
  return `rgba(${channels.join(', ')}, ${alpha.toFixed(3)})`;
}

const background = (color: string) => `background-color: ${color}; background-image: none; background-gradient-direction: none;`;

/** The theme card: the GNOME accent colour, slightly transparent so that the wallpaper shows through and blurs. */
const ACCENT_ALPHA = 0.8;
const accentCard = () => {
  const { red, green, blue } = accentColor();
  return background(`rgba(${red}, ${green}, ${blue}, ${ACCENT_ALPHA})`);
};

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
  ) {}

  start(): void {}
  stop(): void {}

  /** Undefined while the widget's JavaScript module is loading: callers retry when `catalog.loaded` changes. */
  create(instance: WidgetInstance, monitor: Record<string, unknown>, options: ViewOptions = {}): WidgetView | undefined {
    const entry = this.catalog.entry(instance.widget);
    const create = this.catalog.creator(instance.widget);
    if (entry && !create && !entry.manifest.language) return undefined;
    const scope = new ViewScope((error) => this.instances.report(instance.id, error));
    let result: any;
    try {
      if (!entry || !create) throw new Error(`Widget non installé : ${instance.widget}`);
      if (!entry.manifest.targets.includes(instance.target)) throw new Error(`Widget indisponible pour cette surface : ${instance.widget}`);
      const config = widgetConfiguration(entry.manifest.configuration ?? [], instance.config);
      let actor: St.Widget | undefined;
      // The card has no animated background any more: widgets that report a level keep their static card.
      const api = createWidgetApi({ fs: this.catalog.fs, settings: this.settings, clock: this.clock, instances: this.instances, extensions: this.extensions },
        { instance, entry, config, screen: options.screen, setDynamicLevel: () => undefined }, scope);
      result = create({ api, instance, monitor, target: instance.target, config, ...options, orientation: Clutter.Orientation } as any) as any;
      if (!result?.actor || typeof result.actor.add_child !== 'function') throw new Error('create(context) doit retourner {actor, destroy?}');
      if (instance.target === 'topbar') result = { ...result, actor: createTopbarSurface(result.actor) };
      actor = result.actor;
      const style = config['background-style'];
      result.actor.add_style_class_name(`g-os-widget-background-${style}`);
      result.actor.add_style_class_name(`g-os-widget-shadow-${config.shadow}`);
      result.actor.add_style_class_name(`g-os-widget-surface-${instance.target}`);
      for (const key of ['text-shadow', 'icon-shadow']) {
        if (config[key]) result.actor.add_style_class_name(`g-os-widget-${key}`);
      }
      if (style === 'custom') {
        result.actor.set_style(background(widgetColor(config['background-color'])));
      } else if (style === 'transparent') {
        result.actor.set_style(background('transparent'));
      } else {
        // Theme: the card takes the GNOME accent colour, and changes with it.
        result.actor.set_style(accentCard());
        const stop = onAccentColor(() => actor?.set_style(accentCard()));
        result.actor.connect('destroy', stop);
      }
      this.instances.clearError(instance.id);
    } catch (error) {
      this.instances.report(instance.id, error);
      result = { actor: createWidgetError(`${instance.widget} : ${error instanceof Error ? error.message : String(error)}`) };
    }
    const view = result as WidgetView;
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
