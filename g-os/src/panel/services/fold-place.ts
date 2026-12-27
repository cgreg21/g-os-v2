import type { SettingsService } from '../../core/services/settings-service.ts';
import { foldByPlace, wholeLayout } from '../models/panel-fold.ts';

/**
 * Before, the items to fold were ticked in a list (`panel-collapse-items`); now they are those placed before the arrow.
 * Gives the saved bar the layout that folds the same ones, once.
 */
export function adoptFoldPlace(settings: SettingsService): void {
  const ticked = settings.strv('panel-collapse-items');
  if (settings.bool('panel-fold-by-place') && !ticked.length) return;
  if (!['panel-layout', 'panel-collapse-items', 'panel-fold-by-place'].every((key) => settings.settings.is_writable(key))) return;
  const saved = settings.strv('panel-layout');
  if (saved.length || ticked.length) settings.setStrv('panel-layout', foldByPlace(wholeLayout(saved, ticked), ticked));
  settings.setBool('panel-fold-by-place', true);
  settings.setStrv('panel-collapse-items', []);
}
