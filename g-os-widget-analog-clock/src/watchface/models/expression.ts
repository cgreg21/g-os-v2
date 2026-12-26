/**
 * The small language of the faces: `minuteAngle`, `max(0.05, px)`, `i % 5 == 0 ? ink : fade(ink, 0.5)`.
 * It is read here and never given to the engine of JavaScript, so a face that was downloaded can only draw.
 * The names and the kinds are checked when the face is loaded: a face that loads cannot fail while it is drawn.
 */
import type { Rgba } from 'gnome-extension-framework/runtime';

/** A condition is a number: 0 is false. */
export type Kind = 'number' | 'text' | 'color';
export type Value = number | string | Rgba;

/** What the names are worth, for one drawing. The scope of a repetition inherits from the one around it. */
export type Values = Record<string, Value>;
export type Names = ReadonlyMap<string, Kind>;

export interface Expression {
  readonly kind: Kind;
  read(values: Values): Value;
}

export interface ExpressionFunction {
  readonly takes: readonly Kind[];
  /** The last kind of `takes` can be repeated. */
  readonly many?: boolean;
  readonly gives: Kind;
  call(values: Values, ...given: any[]): Value;
}
export type Functions = Readonly<Record<string, ExpressionFunction>>;

const LONGEST = 400;
const KIND_NAMES: Readonly<Record<Kind, string>> = { number: 'un nombre', text: 'un texte', color: 'une couleur' };
export const kindName = (kind: Kind): string => KIND_NAMES[kind];

type Token = { readonly type: 'number' | 'name' | 'color' | 'text' | 'sign' | 'end'; readonly text: string };

const TOKEN = /\s*(?:(\d+\.?\d*|\.\d+)|([a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*)|(#[0-9a-fA-F]+)|'([^']*)'|(<=|>=|==|!=|&&|\|\||[-+*/%<>!?:(),]))/y;

function tokensOf(source: string): Token[] {
  const tokens: Token[] = [];
  const text = source.trimEnd();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const start = TOKEN.lastIndex;
    const found = TOKEN.exec(text);
    if (!found) throw new Error(`« ${text.slice(start).trim().slice(0, 12)} » n’est pas compris`);
    const [, number, name, color, string, sign] = found;
    tokens.push(number !== undefined ? { type: 'number', text: number } : name !== undefined ? { type: 'name', text: name }
      : color !== undefined ? { type: 'color', text: color } : string !== undefined ? { type: 'text', text: string } : { type: 'sign', text: sign! });
  }
  return [...tokens, { type: 'end', text: 'la fin' }];
}

type Operation = (left: any, right: any) => number;
const truth = (value: boolean): number => (value ? 1 : 0);

/** The operators from the weakest to the strongest; « && » and « || » are apart, they do not always read their right side. */
const LEVELS: readonly Readonly<Record<string, Operation>>[] = [
  { '==': (a, b) => truth(a === b), '!=': (a, b) => truth(a !== b) },
  { '<': (a, b) => truth(a < b), '<=': (a, b) => truth(a <= b), '>': (a, b) => truth(a > b), '>=': (a, b) => truth(a >= b) },
  { '+': (a, b) => a + b, '-': (a, b) => a - b },
  // The rest of a division has the sign of the divisor: an angle stays between 0 and 360.
  { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a - b * Math.floor(a / b) },
];

class Parser {
  private position = 0;

  constructor(private readonly tokens: readonly Token[], private readonly names: Names, private readonly functions: Functions) {}

  private get next(): Token {
    return this.tokens[this.position]!;
  }

  private accept(sign: string): boolean {
    if (this.next.type !== 'sign' || this.next.text !== sign) return false;
    this.position++;
    return true;
  }

  private expect(sign: string): void {
    if (!this.accept(sign)) throw new Error(`« ${sign} » est attendu avant ${this.next.type === 'end' ? 'la fin' : `« ${this.next.text} »`}`);
  }

  private static need(expression: Expression, kind: Kind, where: string): Expression {
    if (expression.kind !== kind) throw new Error(`${where} attend ${kindName(kind)}, pas ${kindName(expression.kind)}`);
    return expression;
  }

  parse(): Expression {
    const expression = this.choice();
    if (this.next.type !== 'end') throw new Error(`« ${this.next.text} » n’a pas sa place ici`);
    return expression;
  }

  private choice(): Expression {
    const condition = this.either();
    if (!this.accept('?')) return condition;
    Parser.need(condition, 'number', '« ? »');
    const yes = this.choice();
    this.expect(':');
    const no = Parser.need(this.choice(), yes.kind, '« : »');
    return { kind: yes.kind, read: (values) => (condition.read(values) ? yes : no).read(values) };
  }

  private either(): Expression {
    let left = this.both();
    while (this.accept('||')) {
      const [first, second] = [Parser.need(left, 'number', '« || »'), Parser.need(this.both(), 'number', '« || »')];
      left = { kind: 'number', read: (values) => truth(Boolean(first.read(values)) || Boolean(second.read(values))) };
    }
    return left;
  }

  private both(): Expression {
    let left = this.level(0);
    while (this.accept('&&')) {
      const [first, second] = [Parser.need(left, 'number', '« && »'), Parser.need(this.level(0), 'number', '« && »')];
      left = { kind: 'number', read: (values) => truth(Boolean(first.read(values)) && Boolean(second.read(values))) };
    }
    return left;
  }

  private level(index: number): Expression {
    const operators = LEVELS[index];
    if (!operators) return this.sign();
    let left = this.level(index + 1);
    while (this.next.type === 'sign' && Object.hasOwn(operators, this.next.text)) {
      const { text } = this.next;
      this.position++;
      const right = this.level(index + 1);
      // Two texts can be compared; everything else is done with numbers.
      const kind = index === 0 && left.kind === 'text' ? 'text' : 'number';
      const [first, second] = [Parser.need(left, kind, `« ${text} »`), Parser.need(right, kind, `« ${text} »`)];
      const operation = operators[text]!;
      left = { kind: 'number', read: (values) => operation(first.read(values), second.read(values)) };
    }
    return left;
  }

  private sign(): Expression {
    for (const sign of ['-', '!'] as const) {
      if (!this.accept(sign)) continue;
      const value = Parser.need(this.sign(), 'number', `« ${sign} »`);
      return { kind: 'number', read: sign === '-' ? (values) => -(value.read(values) as number) : (values) => truth(!value.read(values)) };
    }
    return this.value();
  }

  private value(): Expression {
    if (this.accept('(')) {
      const inside = this.choice();
      this.expect(')');
      return inside;
    }
    const { type, text } = this.next;
    this.position++;
    switch (type) {
      case 'number': return constant('number', Number(text));
      case 'text': return constant('text', text);
      case 'color': return constant('color', hexColor(text));
      case 'name': return this.accept('(') ? this.call(text) : this.name(text);
      default: throw new Error(type === 'end' ? 'il manque une valeur à la fin' : `« ${text} » n’a pas sa place ici`);
    }
  }

  private name(name: string): Expression {
    const kind = this.names.get(name);
    if (!kind) throw new Error(`« ${name} » n’existe pas${Object.hasOwn(this.functions, name) ? ' sans parenthèses' : ''}`);
    return { kind, read: (values) => values[name]! };
  }

  private call(name: string): Expression {
    if (!Object.hasOwn(this.functions, name)) throw new Error(`la fonction « ${name} » n’existe pas`);
    const { takes, many = false, gives, call } = this.functions[name]!;
    const given: Expression[] = [];
    if (!this.accept(')')) {
      do given.push(Parser.need(this.choice(), takes[Math.min(given.length, takes.length - 1)]!, `« ${name}() »`)); while (this.accept(','));
      this.expect(')');
    }
    if (many ? given.length < takes.length : given.length !== takes.length) throw new Error(`« ${name}() » attend ${takes.length} valeur${takes.length > 1 ? 's' : ''}${many ? ' ou plus' : ''}`);
    return { kind: gives, read: (values) => call(values, ...given.map((one) => one.read(values))) };
  }
}

export const constant = (kind: Kind, value: Value): Expression => ({ kind, read: () => value });

/** `#rrggbb`, or `#rrggbbaa` with its opacity. */
export function hexColor(text: string): Rgba {
  if (!/^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text)) throw new Error(`« ${text} » n’est pas une couleur : #rrggbb ou #rrggbbaa`);
  const part = (index: number): number => parseInt(text.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return { red: part(0), green: part(1), blue: part(2), alpha: text.length > 7 ? part(3) : 1 };
}

/** Reads an expression. Throws with what is wrong with it. */
export function parseExpression(source: string, names: Names, functions: Functions): Expression {
  if (source.length > LONGEST) throw new Error(`une expression fait ${LONGEST} caractères au plus`);
  return new Parser(tokensOf(source), names, functions).parse();
}

/** A number as it is written on a dial: without the noise of the computations. */
const written = (value: Value): string => (typeof value === 'number' ? String(Math.round(value * 100) / 100 + 0) : String(value));

/** Reads a text whose parts in braces are expressions: `{hour}:{two(minute)}`. */
export function parseText(source: string, names: Names, functions: Functions): (values: Values) => string {
  const parts = source.split(/(\{[^{}]*\})/).filter((part) => part !== '').map((part) => {
    if (!part.startsWith('{') || !part.endsWith('}')) {
      if (/[{}]/.test(part)) throw new Error('une accolade n’est pas fermée');
      return () => part;
    }
    const expression = parseExpression(part.slice(1, -1), names, functions);
    if (expression.kind === 'color') throw new Error(`« ${part} » est une couleur, pas un texte`);
    return (values: Values) => written(expression.read(values));
  });
  return (values) => parts.map((part) => part(values)).join('');
}
