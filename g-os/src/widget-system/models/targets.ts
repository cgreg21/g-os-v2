/** Surfaces a widget can be placed on: the desktop of a monitor, the Dock, or the top bar of a monitor. */
export const WIDGET_TARGETS = ['desktop', 'dock', 'topbar'] as const;

export type WidgetTarget = (typeof WIDGET_TARGETS)[number];
