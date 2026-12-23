import St from 'gi://St';
import {
  Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  CALCULATOR_TITLE, calculationError, calculatorCompact, SHOWN_CALCULATIONS, shownResult, withCalculation, type Calculation,
} from './calculator-format.ts';

/** Values of the `configuration` fields declared in widget.json (none). */
export interface CalculatorConfig {
  readonly [key: string]: string | number | boolean;
}

/** The persistent state: the last expression, its result and the ones before. */
export interface CalculatorState {
  readonly expression?: string;
  readonly result?: string;
  readonly history?: readonly Calculation[];
  readonly [key: string]: unknown;
}

@Component({selector: 'g-os-calculator-widget', templateUrl: './widget.component.gtpl'})
export default class CalculatorWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'calculator-widget';
  readonly context = input.required<GosWidgetContext<CalculatorConfig, CalculatorState>>();
  /** The calculation in progress, or its error; null shows the saved result. */
  readonly pending = signal<string | null>(null);
  /** The expression typed in the entry. */
  readonly expression = signal('');
  /** The result has just been copied. */
  readonly copied = signal(false);
  readonly refs = {
    entry: (entry: {clutter_text: {connect(name: string, callback: () => void): unknown}}) => {
      entry.clutter_text.connect('activate', () => this.calculate());
    },
  };
  private serial = 0;
  private closed = false;

  onInit(): void {
    const {api} = this.context();
    this.expression.set(this.context().state.get().expression ?? '');
    // A new saved state replaces the message of the last calculation.
    effect(() => {
      this.context().state.get();
      this.pending.set(null);
      this.copied.set(false);
    });
    api.onCleanup(() => {
      this.closed = true;
      this.serial++;
    });
    const {compact, compactFormat} = api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(calculatorCompact(this.shown(), this.context().state.get().expression, compactFormat)));
  }

  title(): string {
    return CALCULATOR_TITLE;
  }

  shown(): string {
    return shownResult(this.pending.get(), this.context().state.get().result);
  }

  /** All of them in a menu, which has the room. */
  history(): readonly Calculation[] {
    const all = this.context().state.get().history ?? [];
    return (this.context().raw as {panel?: boolean}).panel ? all : all.slice(0, SHOWN_CALCULATIONS);
  }

  copy(): void {
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, shownResult(null, this.context().state.get().result));
    this.copied.set(true);
  }

  reuse({expression, result}: Calculation): void {
    this.serial++;
    this.expression.set(expression);
    this.context().state.set({...this.context().state.get(), expression, result});
  }

  calculate(): void {
    const expression = this.expression.get().trim();
    if (!expression) return;
    const request = ++this.serial;
    this.pending.set('Calcul…');
    this.context().api.solve(expression).then((value) => {
      if (!this.closed && request === this.serial)
        this.context().state.set({
          ...this.context().state.get(), expression, result: value,
          history: withCalculation(this.context().state.get().history ?? [], {expression, result: value}),
        });
    }).catch((error: Error) => {
      if (!this.closed && request === this.serial) this.pending.set(calculationError(error.message));
    });
  }

  clear(): void {
    this.serial++;
    this.expression.set('');
    this.pending.set(null);
    this.context().state.set({...this.context().state.get(), expression: '', result: '0'});
  }
}
