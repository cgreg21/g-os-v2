/** The colour of a gauge, kept apart from GJS so that it can be tested with Node. */
export type GaugeTone = 'normal' | 'warning' | 'alert' | 'none';

const WARNING = 30;
const ALERT = 15;

/** A battery warns when it is low, a memory or a disk when there is little room left. */
export function gaugeTone(level: number | null, warns: 'low' | 'high' | 'never'): GaugeTone {
    if (level === null)
        return 'none';
    if (warns === 'never')
        return 'normal';
    const left = warns === 'low' ? level : 100 - level;
    // A memory that is well used is no trouble: only what is nearly full is.
    const scale = warns === 'low' ? 1 : 1 / 2;
    return left <= ALERT * scale ? 'alert' : left <= WARNING * scale ? 'warning' : 'normal';
}
