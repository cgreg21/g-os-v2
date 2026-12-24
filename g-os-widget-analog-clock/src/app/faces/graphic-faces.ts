import { parseColor } from 'gnome-extension-framework/runtime';
import { pointAt, turn, type Point } from '../dial-geometry.ts';
import { fade, HOURS, MINUTES, over, slotsAt, two, type Face } from '../dial.ts';
import { drawInfos } from '../infos/small-dial.ts';

/** The hour in the middle; the minutes turn around it, and the current one stops at 3 o'clock. */
export const concentric: Face = {
  palette: { dial: '#17141f', ink: '#eee6ff', accent: '#c9adff' },
  slots: slotsAt(0.47, 0.19, ['top', 'bottom']),
  draw(dial) {
    const { pen, ink, soft, accent, now, seconds, detailed, tiny } = dial;
    const passed = now.getMinutes() + (seconds ? now.getSeconds() / 60 : 0);
    const angleOf = (minute: number) => turn(minute - passed, 60) + Math.PI / 2;
    for (const { minute } of MINUTES) {
      const angle = angleOf(minute);
      // The current minute is written in the pill, that hides the ones beside it.
      if (Math.cos(angle - Math.PI / 2) > (tiny ? 0.86 : 0.94) || (tiny && minute % 5 !== 0)) continue;
      const beside = [1, 4].includes(minute % 5);
      if (beside && detailed) continue;
      if (minute % 5 !== 0) pen.mark(angle, 0.14, 0.05, Math.max(0.014, pen.pixels(0.8)), soft);
      else if (detailed) pen.text(two(minute), pointAt(angle, pen.edge(angle, 0.17)), 0.15, soft);
      else pen.disc(pointAt(angle, pen.edge(angle, 0.16)), 0.04, soft);
    }
    drawInfos(dial, this.slots);
    const pill: Point = [tiny ? 0.6 : 0.7, 0];
    pen.pill(pill, tiny ? 0.66 : 0.44, tiny ? 0.48 : 0.3, tiny ? 0.24 : 0.15, accent);
    pen.text(two(now.getMinutes()), pill, tiny ? 0.38 : 0.23, over(accent));
    pen.text(String(now.getHours()), [tiny ? -0.26 : -0.08, 0], 0.72, ink);
  },
};

/** The hours, the minutes and the seconds, each one filling its ring. */
export const arcs: Face = {
  palette: { dial: '#0d0f13', ink: '#f5f5f7', accent: '#ff6b5e' },
  slots: { bottom: { middle: [0, 0.18], radius: 0.18 } },
  draw(dial) {
    const { pen, ink, soft, accent, angles, now, seconds, detailed, tiny, infos } = dial;
    const rings = [[angles.minute, accent], [angles.hour, parseColor('#ffd166')], ...(seconds ? [[angles.second, parseColor('#4ecdc4')] as const] : [])] as const;
    rings.forEach(([angle, colour], index) => {
      const inset = 0.13 + index * 0.17;
      pen.band(inset, 0.12, fade(colour, 0.2), 0, Math.PI * 2);
      pen.band(inset, 0.12, colour, 0, Math.max(0.01, angle));
    });
    if (!tiny) pen.text(`${now.getHours()}:${two(now.getMinutes())}`, [0, infos.bottom ? -0.16 : detailed ? -0.05 : 0], 0.23, ink);
    drawInfos(dial, this.slots);
    if (detailed && !infos.bottom) pen.text(new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' }).format(now), [0, 0.15], 0.11, soft);
  },
};

/** Two wide hands as smooth as pebbles, and nothing else. */
export const pebbles: Face = {
  palette: { dial: '#f8dcc6', ink: '#27405c', accent: '#ea5b32' },
  slots: slotsAt(0.47, 0.24),
  draw(dial) {
    const { pen, ink, accent, angles, seconds } = dial;
    for (const { hour, angle } of HOURS) if (hour % 3 === 0) pen.disc(pointAt(angle, pen.edge(angle, 0.14)), 0.035, fade(ink, 0.35));
    drawInfos(dial, this.slots);
    pen.ray(angles.minute, 0, 0.66, 0.2, ink);
    pen.ray(angles.hour, 0, 0.36, 0.2, accent);
    pen.disc([0, 0], 0.04, over(accent));
    if (seconds) pen.disc(pointAt(angles.second, pen.edge(angles.second, 0.14)), 0.055, accent);
  },
};

/** Everything is made of dots, as on a small screen of lights. */
export const dots: Face = {
  palette: { dial: '#050506', ink: '#f2f2f2', accent: '#ff3b30' },
  slots: slotsAt(0.46, 0.25),
  draw(dial) {
    const { pen, ink, accent, angles, now, seconds } = dial;
    for (const { minute, angle } of MINUTES) {
      const lit = seconds && minute <= now.getSeconds();
      const current = seconds && minute === now.getSeconds();
      pen.disc(pointAt(angle, pen.edge(angle, 0.09)), minute % 5 === 0 ? 0.034 : 0.02, current ? accent : fade(ink, lit ? 1 : 0.3));
    }
    drawInfos(dial, this.slots);
    for (let dot = 1; dot <= 6; dot++) pen.disc(pointAt(angles.minute, dot * 0.115), 0.038, ink);
    for (let dot = 1; dot <= 3; dot++) pen.disc(pointAt(angles.hour, dot * 0.14), 0.062, ink);
    pen.disc([0, 0], 0.062, accent);
  },
};
