/**
 * What stands at the place of a widget: the widget, nothing while it has no data, or its icon while the layout is
 * edited, so that it can still be moved.
 */
export type Presence = 'widget' | 'icon' | 'absent';

export function presenceOf(empty: boolean, editing: boolean): Presence {
  if (!empty) return 'widget';
  return editing ? 'icon' : 'absent';
}
