import type { Face } from '../dial.ts';
import { arcs, concentric, dots, pebbles } from './graphic-faces.ts';
import { chronograph, diver, field, pilot } from './instrument-faces.ts';
import { classic, minimal, moon } from './quiet-faces.ts';

/** The faces by the value of the "face" option, in the order of the preferences (widget.json). */
export const FACES: Readonly<Record<string, Face>> = {
  classic, concentric, pilot, field, diver, chronograph, minimal, arcs, pebbles, moon, dots,
};
