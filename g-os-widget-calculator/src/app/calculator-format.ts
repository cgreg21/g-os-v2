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
