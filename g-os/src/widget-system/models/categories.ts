/** Categories of the desktop widgets, in the order of the gallery filters. */
export const WIDGET_CATEGORIES = ['Horloges', 'Productivité', 'Outils', 'Multimédia', 'Météo', 'Système'] as const;

/** Category of widgets whose manifest names none, or an unknown one. */
export const OTHER_CATEGORY = 'Autres';

/** The category of a widget: its manifest value when it is known, else the other category. */
export function categoryOf(category: string | undefined): string {
  return (WIDGET_CATEGORIES as readonly string[]).includes(category ?? '') ? category! : OTHER_CATEGORY;
}

/** The categories that have at least one widget, in gallery order, with the other category last. */
export function presentCategories(categories: readonly string[]): string[] {
  const present = new Set(categories);
  const ordered = WIDGET_CATEGORIES.filter((category) => present.has(category));
  return present.has(OTHER_CATEGORY) ? [...ordered, OTHER_CATEGORY] : ordered;
}
