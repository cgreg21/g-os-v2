import { Component, computed, input, type DrawFunction } from 'gnome-extension-framework/runtime';
import { sizeStyle } from './meter-layout.ts';
import { parseColor, type Rgba } from './ring-colors.ts';

/** A circle of charge from 0 to 100 %, drawn on a St drawing area. */
@Component({ selector: 'g-os-battery-ring', templateUrl: './battery-ring.component.gtpl' })
export class BatteryRingComponent {
  readonly value = input(0);
  readonly size = input(56);
  readonly tint = input('#30d158');
  readonly track = input('#ffffff');

  sizeStyle(): string {
    return sizeStyle(this.size(), this.size());
  }

  readonly draw = computed(() => drawRing(Number(this.value()) || 0, parseColor(this.tint()), parseColor(this.track())));
}

function drawRing(value: number, tint: Rgba, track: Rgba): DrawFunction {
  return (context, width, height) => {
    const centreX = width / 2;
    const centreY = height / 2;
    const radius = Math.max(1, Math.min(width, height) / 2 - 4);
    const lineWidth = Math.max(2, radius * 0.16);
    const start = -Math.PI / 2;
    const fraction = Math.max(0, Math.min(100, value)) / 100;

    context.save();
    context.setLineWidth(lineWidth);
    context.setSourceRGBA(track.red, track.green, track.blue, 0.2 * track.alpha);
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.stroke();
    if (fraction > 0) {
      context.setSourceRGBA(tint.red, tint.green, tint.blue, tint.alpha);
      context.arc(centreX, centreY, radius, start, start + Math.PI * 2 * fraction);
      context.stroke();
    }
    context.restore();
  };
}
