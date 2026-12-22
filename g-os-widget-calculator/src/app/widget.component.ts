import {
  Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {CALCULATOR_TITLE, shownResult, topbarResult} from './calculator-format.ts';

/** Values of the `configuration` fields declared in widget.json (none). */
export interface CalculatorConfig {
  readonly [key: string]: string | number | boolean;
}

/** The persistent state: the last expression and its result. */
export interface CalculatorState {
  readonly expression?: string;
  readonly result?: string;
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
  private serial = 0;
  private closed = false;

  onInit(): void {
    const {api} = this.context();
    this.expression.set(this.context().state.get().expression ?? '');
    // A new saved state replaces the message of the last calculation.
    effect(() => {
      this.context().state.get();
      this.pending.set(null);
    });
    api.onCleanup(() => {
      this.closed = true;
      this.serial++;
    });
  }

  title(): string {
    return CALCULATOR_TITLE;
  }

  shown(): string {
    return shownResult(this.pending.get(), this.context().state.get().result);
  }

  topResult(): string {
    return topbarResult(this.context().state.get().result);
  }

  calculate(): void {
    const expression = this.expression.get().trim();
    if (!expression) return;
    const request = ++this.serial;
    this.pending.set('Calcul…');
    this.context().api.solve(expression).then((value) => {
      if (!this.closed && request === this.serial)
        this.context().state.set({...this.context().state.get(), expression, result: value});
    }).catch((error: Error) => {
      if (!this.closed && request === this.serial) this.pending.set(error.message);
    });
  }

  clear(): void {
    this.serial++;
    this.expression.set('');
    this.pending.set(null);
    this.context().state.set({...this.context().state.get(), expression: '', result: '0'});
  }
}
