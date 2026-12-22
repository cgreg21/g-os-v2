import { Component, computed, input, type DrawFunction } from 'gnome-extension-framework/runtime';

/** The accent blue of the charts of g-os. */
const CURVE_RED = 10 / 255;
const CURVE_GREEN = 132 / 255;
const CURVE_BLUE = 1;

/** A line chart of the last values (0 to 100), drawn on a St drawing area. */
@Component({selector: 'g-os-sparkline', templateUrl: './sparkline.component.gtpl'})
export class SparklineComponent {
  readonly width = input(192);
  readonly height = input(48);
  readonly values = input<readonly number[]>([]);
  readonly draw = computed(() => drawCurve(this.values().slice(-32)));
}

function drawCurve(values: readonly number[]): DrawFunction {
  return (context, width, height) => {
    if (values.length === 0 || width <= 0 || height <= 0) return;
    const points = values.map((value, index) => [
      values.length === 1 ? 0 : index * width / (values.length - 1),
      height - Math.max(0, Math.min(100, value)) / 100 * (height - 4) - 2,
    ] as const);
    const first = points[0]!;
    const last = points.at(-1)!;
    const right = values.length === 1 ? width : last[0];

    // The filled area under the curve.
    context.save();
    context.moveTo(first[0], height);
    for (const [x, y] of points) context.lineTo(x, y);
    if (values.length === 1) context.lineTo(width, first[1]);
    context.lineTo(right, height);
    context.setSourceRGBA(CURVE_RED, CURVE_GREEN, CURVE_BLUE, 0.14);
    context.fill();

    // The curve itself.
    context.moveTo(first[0], first[1]);
    for (const [x, y] of points.slice(1)) context.lineTo(x, y);
    if (values.length === 1) context.lineTo(width, first[1]);
    context.setSourceRGBA(CURVE_RED, CURVE_GREEN, CURVE_BLUE, 0.95);
    context.setLineWidth(2.5);
    context.stroke();
    context.restore();
  };
}
