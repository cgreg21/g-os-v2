import { isRecord, readList, readRecord } from 'gnome-extension-framework/runtime';

/** What the Android application and g-os say to each other. Everything that comes from the network is checked here. */

export type ButtonKind = 'app' | 'action' | 'url' | 'keys';

/** A button of the deck. */
export interface DeckButton {
  readonly kind: ButtonKind;
  /** The desktop file, the name of the action, the address, or the shortcut as `<Primary>c`. */
  readonly value: string;
  readonly title: string;
}

/** The deck shown while an application of the computer has the focus. */
export interface AppDeck {
  /** The desktop file of the application. */
  readonly app: string;
  readonly title: string;
  readonly buttons: DeckButton[];
}

export type Request =
  | { t: 'media'; a: 'playPause' | 'previous' | 'next' }
  | { t: 'seek'; s: number }
  | { t: 'volume' | 'brightness'; v: number }
  | { t: 'mute' | 'catalog' | 'clip' }
  | ({ t: 'run' } & DeckButton)
  | { t: 'deck'; buttons: DeckButton[] }
  | ({ t: 'app-deck' } & AppDeck)
  | { t: 'copy' | 'text'; s: string }
  | { t: 'open'; url: string }
  | { t: 'move'; x: number; y: number }
  | { t: 'scroll'; x: number; y: number; end: boolean }
  | { t: 'button'; b: 1 | 2 | 3; down: boolean }
  | { t: 'keys'; s: string }
  | { t: 'notif'; key: string; app: string; title: string; text: string }
  | { t: 'notif-gone'; key: string };

const KINDS: readonly unknown[] = ['app', 'action', 'url', 'keys'];
const MEDIA: readonly unknown[] = ['playPause', 'previous', 'next'];
const MAX_BUTTONS = 120;
const MAX_DECKS = 100;
const MAX_TEXT = 1024 * 1024;
/** The farthest the pointer goes in one message, in pixels. */
const FAR = 4000;

const text = (value: unknown, limit: number): string => (typeof value === 'string' ? value.slice(0, limit) : '');
const number = (value: unknown, limit: number): number =>
  (typeof value === 'number' && Number.isFinite(value) ? Math.max(-limit, Math.min(limit, value)) : 0);

/** Only the pages of the web: another scheme could start any program. */
export const webAddress = (value: unknown): string => {
  const address = text(value, 4096).trim();
  return /^https?:\/\/[^\s/]/i.test(address) ? address : '';
};

function readButton(value: unknown): DeckButton | null {
  if (!isRecord(value) || !KINDS.includes(value.kind)) return null;
  const kind = value.kind as ButtonKind;
  const target = kind === 'url' ? webAddress(value.value) : text(value.value, 200);
  return target ? { kind, value: target, title: text(value.title, 40) } : null;
}

const readButtons = (values: readonly unknown[]): DeckButton[] => values.slice(0, MAX_BUTTONS).flatMap((value) => readButton(value) ?? []);

export const readDeck = (stored: string): DeckButton[] => readButtons(readList(stored));

function readAppDeck(value: unknown): AppDeck | null {
  if (!isRecord(value) || !Array.isArray(value.buttons)) return null;
  const app = text(value.app, 200);
  return app ? { app, title: text(value.title, 80) || app, buttons: readButtons(value.buttons) } : null;
}

export const readAppDecks = (stored: string): AppDeck[] =>
  readList(stored).flatMap((value) => readAppDeck(value) ?? []).filter(({ buttons }) => buttons.length > 0).slice(0, MAX_DECKS);

/** The decks once this one is saved. One without a button is removed: the general deck is shown again. */
export const withAppDeck = (decks: readonly AppDeck[], { app, title, buttons }: AppDeck): AppDeck[] => {
  const others = decks.filter((deck) => deck.app !== app);
  return buttons.length > 0 ? [...others.slice(0, MAX_DECKS - 1), { app, title, buttons }] : others;
};

/** A message of the application; null when it is not one. */
export function readRequest(message: unknown): Request | null {
  if (!isRecord(message)) return null;
  const { t } = message;
  switch (t) {
    case 'media': return MEDIA.includes(message.a) ? { t, a: message.a as 'next' } : null;
    case 'seek': return { t, s: Math.max(0, number(message.s, 1e6)) };
    case 'volume': case 'brightness': return { t, v: Math.max(0, number(message.v, 1)) };
    case 'mute': case 'catalog': case 'clip': return { t };
    case 'run': {
      const button = readButton(message);
      return button && { t, ...button };
    }
    case 'deck': return Array.isArray(message.buttons) ? { t, buttons: readButtons(message.buttons) } : null;
    case 'app-deck': {
      const deck = readAppDeck(message);
      return deck && { t, ...deck };
    }
    case 'copy': case 'text': {
      const s = text(message.s, MAX_TEXT);
      return s ? { t, s } : null;
    }
    case 'open': {
      const url = webAddress(message.url);
      return url ? { t, url } : null;
    }
    case 'move': return { t, x: number(message.x, FAR), y: number(message.y, FAR) };
    case 'scroll': return { t, x: number(message.x, FAR), y: number(message.y, FAR), end: message.end === true };
    case 'button': return [1, 2, 3].includes(message.b as number) ? { t, b: message.b as 1, down: message.down === true } : null;
    case 'keys': {
      const s = text(message.s, 80);
      return s ? { t, s } : null;
    }
    case 'notif': {
      const key = text(message.key, 300);
      return key ? { t, key, app: text(message.app, 80), title: text(message.title, 200), text: text(message.text, 2000) } : null;
    }
    case 'notif-gone': {
      const key = text(message.key, 300);
      return key ? { t, key } : null;
    }
    default: return null;
  }
}

/** A phone or a tablet that was paired. Its token is not kept, only its fingerprint. */
export interface Device {
  readonly id: string;
  readonly name: string;
  readonly hash: string;
}

export function readDevices(stored: string): Device[] {
  return readList(stored).flatMap((value) => {
    if (!isRecord(value)) return [];
    const { id, name, hash } = value;
    return typeof id === 'string' && id && typeof hash === 'string' && hash ? [{ id, hash, name: deviceName(name) }] : [];
  });
}

export const deviceName = (name: unknown): string => text(name, 60).replace(/\s+/g, ' ').trim() || 'Appareil Android';

/** What the server tells the Shell, one JSON object a line. */
export type ServerEvent =
  | { e: 'ready' }
  | { e: 'link'; link: string }
  | { e: 'paired'; device: Device }
  | { e: 'online' | 'offline'; id: string }
  | { e: 'request'; id: string; request: unknown }
  | { e: 'file'; id: string; path: string }
  | { e: 'icon'; n: number; name: string }
  | { e: 'failed'; message: string };

export function readLine(line: string): ServerEvent | null {
  const event = readRecord(line);
  return typeof event.e === 'string' ? event as unknown as ServerEvent : null;
}
