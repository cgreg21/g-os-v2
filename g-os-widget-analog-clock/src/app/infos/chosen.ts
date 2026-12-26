import type { CompactFormat, CompactView } from '../../../../g-os/types/compact-view.js';
import type { AnalogConfig } from '../analog-format.ts';
import { SLOTS, type Dial, type SlotName, type Slots } from '../dial.ts';
import { INFO_KINDS, type InfoKind, type Reading } from './readings.ts';

/** The option of the text under the time, in the large format of the Dock. */
const DOCK_INFO = 'info-dock';

const kindOf = (value: unknown): InfoKind | null => INFO_KINDS.find((kind) => kind === value) ?? null;

/** What the user chose for each slot of the face; the others keep what the face has there. */
function slotKinds(config: AnalogConfig, slots: Slots): (readonly [SlotName, InfoKind])[] {
  return SLOTS.flatMap((name) => {
    const kind = slots[name] && (kindOf(config[`info-${name}`]) ?? slots[name].info);
    return kind ? [[name, kind] as const] : [];
  });
}

/** What has to be followed: nothing is read for the options that do not show. */
export function neededInfos(config: AnalogConfig, slots: Slots, target: string, format: CompactFormat | null): InfoKind[] {
  if (target === 'desktop') return [...new Set(slotKinds(config, slots).map(([, kind]) => kind))];
  return target === 'dock' && format === 'large' ? [kindOf(config[DOCK_INFO]) ?? 'date'] : [];
}

export function chosenInfos(config: AnalogConfig, slots: Slots, reading: (kind: InfoKind) => Reading): Dial['infos'] {
  return Object.fromEntries(slotKinds(config, slots).map(([name, kind]) => [name, reading(kind)]));
}

/** The tile of the Dock: the dial alone, or beside the time and what the user wants to read under it. */
export function clockCompact(config: AnalogConfig, now: Date, draw: unknown, reading: (kind: InfoKind) => Reading, large: boolean): CompactView {
  const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(now);
  const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return {
    pictures: [{ draw }], color: config.color, name: `${time} — ${day}`,
    ...(large ? { title: time, detail: reading(kindOf(config[DOCK_INFO]) ?? 'date').line } : {}),
  };
}
