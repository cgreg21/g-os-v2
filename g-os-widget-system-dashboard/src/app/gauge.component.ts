import { Component, effect, input, signal } from 'gnome-extension-framework/runtime';
import type { Gauge } from './system-dashboard-format.ts';

/** The ring of progress of g-os. */
export interface Ring {
  readonly actor: unknown;
  setValue(value: number, text: string): void;
}

/** A ring with its name and a detail under it. */
@Component({ selector: 'g-os-dashboard-gauge', templateUrl: './gauge.component.gtpl' })
export class GaugeComponent {
  readonly gauge = input.required<Gauge>();
  readonly width = input(80);
  readonly createRing = input.required<() => Ring>();
  private readonly ring = signal<Ring | null>(null);
  readonly refs = {
    ring: (host: { add_child(child: unknown): void }) => {
      const ring = this.createRing()();
      host.add_child(ring.actor);
      this.ring.set(ring);
    },
  };

  onInit(): void {
    effect(() => this.ring.get()?.setValue(this.gauge().level, this.gauge().text));
  }
}
