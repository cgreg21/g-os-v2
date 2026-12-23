import Gio from 'gi://Gio';
import type { SettingsService } from '../../core/services/settings-service.ts';

const EDGE_TILING = 'edge-tiling';
/** Whether g-os turned the option of GNOME off, even after a crash. */
const TURNED_OFF = 'tiling-edge-turned-off';

/** Turns off the half screens of GNOME, which would answer to the same moves of the mouse; the returned function puts them back. */
export function takeOverEdgeTiling(settings: SettingsService): () => void {
  const mutter = new Gio.Settings({ schema_id: 'org.gnome.mutter' });
  if (mutter.get_boolean(EDGE_TILING) && mutter.is_writable(EDGE_TILING)) {
    settings.setBool(TURNED_OFF, true);
    mutter.set_boolean(EDGE_TILING, false);
  }
  return () => {
    if (!settings.bool(TURNED_OFF)) return;
    mutter.set_boolean(EDGE_TILING, true);
    settings.setBool(TURNED_OFF, false);
  };
}
