/** Formats of the calculator, kept apart from GJS so they can be tested with Node. */

export const CALCULATOR_TITLE = 'Calculatrice';

/** The result shown: the calculation in progress or its error, else the saved result. */
export function shownResult(pending: string | null, result: string | undefined): string {
  return pending ?? (result || '0');
}

/** The top bar: the saved result on one line. */
export function topbarResult(result: string | undefined): string {
  return `= ${result || '0'}`;
}

export interface Calculation {
  readonly expression: string;
  readonly result: string;
}

/** The calculations kept, and the ones a widget of the desktop has room for. */
export const KEPT_CALCULATIONS = 5;
export const SHOWN_CALCULATIONS = 2;

/** The history with a new calculation first; the same one is not kept twice. */
export function withCalculation(history: readonly Calculation[], calculation: Calculation): Calculation[] {
  return [calculation, ...history.filter(({expression}) => expression !== calculation.expression)].slice(0, KEPT_CALCULATIONS);
}

/** The error of GNOME Calculator in one short sentence. */
export function calculationError(message: string): string {
  const text = message.replace(/^Error:\s*/, '').split('\n')[0]!.trim();
  return !text || text.startsWith('ErrorCode') ? 'Calcul incorrect' : text;
}
