import {
  Component, effect, input, signal, type GosWidgetContext,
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
export default class CalculatorWidgetComponent {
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

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isDock(): boolean {
    return this.context().target === 'dock';
  }

  /** The 1x1 Dock format shows the calculator icon instead of the result. */
  isSquareDock(): boolean {
    return this.isDock() && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card calculator-widget`;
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
