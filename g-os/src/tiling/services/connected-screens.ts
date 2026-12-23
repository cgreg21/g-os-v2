import type { LayoutScreen } from '../models/window-layouts.ts';

/** A screen in use, and the part of the desktop it shows. */
export interface ConnectedScreen extends LayoutScreen {
  readonly index: number;
}

/**
 * The screens in use, known by their maker, model and serial number: unlike the number GNOME gives them and the name of
 * the socket, these stay the same when they are plugged in elsewhere.
 */
export function connectedScreens(): ConnectedScreen[] {
  const found = (global.backend.get_monitor_manager().get_logical_monitors() ?? []).flatMap((area) => area.get_monitors().map((monitor) => ({
    id: [monitor.get_vendor(), monitor.get_product(), monitor.get_serial()].join(':'), connector: monitor.get_connector(),
    name: monitor.is_builtin() ? 'écran intégré' : monitor.get_display_name(), index: area.get_number(),
  })));
  // Some makers give the same number to every screen.
  return found.map(({ id, connector, name, index }) => ({
    id: found.filter((other) => other.id === id).length > 1 ? `${id}:${connector}` : id, name, index,
  }));
}
