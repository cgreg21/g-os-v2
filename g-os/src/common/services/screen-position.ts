import Clutter from 'gi://Clutter';

const { START, CENTER, END } = Clutter.ActorAlign;
/** In the order of the choices of the preferences: « Haut centre », « Haut gauche »… */
const POSITIONS = [[CENTER, START], [START, START], [END, START], [START, CENTER], [CENTER, CENTER], [END, CENTER],
  [START, END], [CENTER, END], [END, END]];

/** Aligns an actor that fills the screen, for a setting that chooses one of the nine places of the screen. */
export function placeOnScreen(actor: Clutter.Actor, position: number): void {
  [actor.x_align, actor.y_align] = POSITIONS[position] ?? POSITIONS[0]!;
}
