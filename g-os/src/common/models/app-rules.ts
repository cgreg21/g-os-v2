/** What g-os does with some applications. Plain data, so it can be tested with Node. */

import { MAX_WORKSPACES, workspaceText, type NamedWorkspace } from './workspace-names.ts';

export const APP_RULES = 'app-rules';
/** When the concentration mode and the keep-awake of a rule are on. */
const MOMENTS = ['Tant qu’elle est ouverte', 'Quand elle est au premier plan', 'Quand elle est en plein écran'] as const;
export type Moment = 0 | 1 | 2;

export interface AppRule {
  /** The desktop file of the application. */
  readonly app: string;
  readonly moment: Moment;
  readonly concentration: boolean;
  /** Neither suspend nor turn the screen off. */
  readonly awake: boolean;
  /** The workspace its windows open on, from 1; 0 for the one in use. */
  readonly workspace: number;
  /** The volume it starts with, in percent; -1 for the one it had. */
  readonly volume: number;
}

export const newRule = (app: string): AppRule => ({ app, moment: 0, concentration: false, awake: false, workspace: 0, volume: -1 });

const within = (value: unknown, from: number, to: number): boolean => Number.isInteger(value) && (value as number) >= from && (value as number) <= to;

function isRule(value: any): value is AppRule {
  return typeof value?.app === 'string' && value.app !== '' && within(value.moment, 0, MOMENTS.length - 1)
    && typeof value.concentration === 'boolean' && typeof value.awake === 'boolean'
    && within(value.workspace, 0, MAX_WORKSPACES) && within(value.volume, -1, 100);
}

/** The rules of the settings, one for each application; those that cannot be read are left out. */
export function readRules(text: string): AppRule[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isRule).filter((rule, index, rules) => rules.findIndex(({ app }) => app === rule.app) === index) : [];
  } catch {
    return [];
  }
}

/** Adds a rule, or replaces the one of its application. */
export const withRule = (rules: readonly AppRule[], rule: AppRule): AppRule[] =>
  rules.some(({ app }) => app === rule.app) ? rules.map((other) => other.app === rule.app ? rule : other) : [...rules, rule];

/** Whether a rule does something. */
export const isUseful = ({ concentration, awake, workspace, volume }: AppRule): boolean => concentration || awake || workspace > 0 || volume >= 0;

/** A rule in words: "Tant qu’elle est ouverte : concentration, pas de veille · Espace 2 · Volume 40 %". */
export function ruleText({ moment, concentration, awake, workspace, volume }: AppRule, named: readonly NamedWorkspace[] = []): string {
  const kept = [concentration && 'concentration', awake && 'pas de veille'].filter(Boolean).join(', ');
  return [kept && `${MOMENTS[moment]} : ${kept}`, workspace > 0 && workspaceText(named, workspace),
    volume >= 0 && (volume === 0 ? 'Muette' : `Volume ${volume} %`)].filter(Boolean).join(' · ');
}

/** The applications at a moment, by desktop file. */
export interface AppsNow {
  readonly open: ReadonlySet<string>;
  readonly front: string | null;
  readonly fullscreen: ReadonlySet<string>;
}

/** What the rules ask for at a moment. */
export function wantedNow(rules: readonly AppRule[], { open, front, fullscreen }: AppsNow): { concentration: boolean; awake: boolean } {
  const active = rules.filter(({ app, moment }) => moment === 0 ? open.has(app) : moment === 1 ? front === app : fullscreen.has(app));
  return { concentration: active.some((rule) => rule.concentration), awake: active.some((rule) => rule.awake) };
}
