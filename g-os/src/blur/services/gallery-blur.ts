import type St from 'gi://St';
import type {SettingsService} from '../../core/services/settings-service.ts';
import {syncWidgetBlur} from './widget-blur.ts';

/**
 * Blurs what is behind the widget gallery, with the g-os blur (`gallery-blur`, `gallery-blur-radius`). The
 * gallery background is translucent, so the blur shows through it; an opaque background skips the blur.
 */
export function syncGalleryBlur(actor: St.Widget, settings: Pick<SettingsService, 'bool' | 'int'>): void {
  syncWidgetBlur(actor, settings.bool('gallery-blur'), settings.int('gallery-blur-radius'));
}
