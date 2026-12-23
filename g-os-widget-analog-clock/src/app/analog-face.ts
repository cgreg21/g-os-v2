import type { CairoContext, DrawFunction } from 'gnome-extension-framework/runtime';
import { canvasAngle, faceRadius, handAngles, parseColor, type AnalogConfig, type Rgba } from './analog-format.ts';

/** The St drawing area: its style has the colour of the hands. */
interface StyledArea {
  get_theme_node(): { get_foreground_color(): Rgba };
}

/** The clock at a given time: face, marks and hands. */
export function drawClock(config: AnalogConfig, now: Date): DrawFunction {
  return (context, width, height, area) => {
    const centreX = width / 2;
    const centreY = height / 2;
    const radius = faceRadius(width, height);
    const { red, green, blue, alpha } = (area as StyledArea).get_theme_node().get_foreground_color();
    const ink = { red: red / 255, green: green / 255, blue: blue / 255, alpha: alpha / 255 };
    const accent = parseColor(config['accent-color']);
    const angles = handAngles({ hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() });

    context.save();
    if (config['show-face']) drawFace(context, centreX, centreY, radius, ink);
    drawTicks(context, centreX, centreY, radius, ink);
    drawHand(context, centreX, centreY, angles.hour, radius * 0.5, radius * 0.07, ink);
    drawHand(context, centreX, centreY, angles.minute, radius * 0.8, radius * 0.045, ink);
    if (config['show-seconds'])
      drawHand(context, centreX, centreY, angles.second, radius * 0.9, radius * 0.02, accent);
    context.setSourceRGBA(ink.red, ink.green, ink.blue, ink.alpha);
    context.arc(centreX, centreY, radius * 0.05, 0, Math.PI * 2);
    context.fill();
    context.restore();
  };
}

/** The face: a faint disc with a hairline rim, as on the macOS clock. */
function drawFace(context: CairoContext, x: number, y: number, radius: number, ink: Rgba): void {
  context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.1 * ink.alpha);
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.16 * ink.alpha);
  context.setLineWidth(1);
  context.arc(x, y, Math.max(0.5, radius - 0.5), 0, Math.PI * 2);
  context.stroke();
}

/** Hour marks are short bars, minute marks small dots, as on the macOS clock. */
function drawTicks(context: CairoContext, x: number, y: number, radius: number, ink: Rgba): void {
  for (let index = 0; index < 60; index++) {
    const angle = canvasAngle((index / 60) * Math.PI * 2);
    if (index % 5 === 0) {
      const outer = radius * 0.96;
      const inner = radius * 0.8;
      context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.95 * ink.alpha);
      context.setLineWidth(Math.max(1, radius * 0.05));
      context.moveTo(x + inner * Math.cos(angle), y + inner * Math.sin(angle));
      context.lineTo(x + outer * Math.cos(angle), y + outer * Math.sin(angle));
      context.stroke();
    } else {
      context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.55 * ink.alpha);
      context.arc(x + radius * 0.9 * Math.cos(angle), y + radius * 0.9 * Math.sin(angle), Math.max(0.8, radius * 0.018), 0, Math.PI * 2);
      context.fill();
    }
  }
}

/** A hand is a line with a round end: the tip is a disc of the hand's width. */
function drawHand(context: CairoContext, x: number, y: number, clockwise: number, length: number,
  width: number, colour: Rgba): void {
  const angle = canvasAngle(clockwise);
  const tipX = x + length * Math.cos(angle);
  const tipY = y + length * Math.sin(angle);
  const thickness = Math.max(1, width);
  context.setSourceRGBA(colour.red, colour.green, colour.blue, colour.alpha);
  context.setLineWidth(thickness);
  context.moveTo(x, y);
  context.lineTo(tipX, tipY);
  context.stroke();
  context.arc(tipX, tipY, thickness / 2, 0, Math.PI * 2);
  context.fill();
}
