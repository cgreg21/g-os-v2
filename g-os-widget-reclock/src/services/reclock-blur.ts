/** The frosted glass of the texts: asks g-os for the blur behind each element, and knows which ones really have it. */
import { signal } from 'gnome-extension-framework/runtime';
import { elementStyle, visibleElements, type Config, type ElementId, type Target } from './reclock-config.ts';

/** Missing from the first versions of g-os: the texts then keep their usual colours. */
export interface BlurApi {
  blurText?(label: object, radius: number, changed: (shown: boolean) => void): void;
}

/** The name of the style class of an element, given by the template. */
const classOf = (id: ElementId): string => `g-os-reclock-${id}`;

export class ReclockBlur {
  private readonly shown = signal<readonly ElementId[]>([]);
  private readonly asked = new WeakSet<object>();

  /** Blurs behind the labels that ask for it, each one once: to call again when labels may have appeared. */
  follow(api: BlurApi, config: Config, target: Target, labels: readonly { style_class?: string | null }[]): void {
    for (const id of visibleElements(config, target)) {
      const { blur, blurRadius } = elementStyle(config, id);
      const label = blur ? labels.find(({ style_class }) => style_class?.split(' ').includes(classOf(id))) : undefined;
      if (!label || this.asked.has(label)) continue;
      this.asked.add(label);
      api.blurText?.(label, blurRadius, (shown) => {
        const others = this.shown.get().filter((one) => one !== id);
        this.shown.set(shown ? [...others, id] : others);
      });
    }
  }

  /** Whether the blur is behind this element now: g-os puts it aside to save energy. */
  behind(id: ElementId): boolean {
    return this.shown.get().includes(id);
  }
}
