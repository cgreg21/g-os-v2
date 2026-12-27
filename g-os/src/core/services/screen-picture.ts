import Clutter from 'gi://Clutter';
import Mtk from 'gi://Mtk';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** What a screen shows, painted at once, without the pointer; or null. */
export function takePicture(index: number): Clutter.Content | null {
  const monitor = Main.layoutManager.monitors[index];
  if (!monitor) return null;
  const { x, y, width, height } = monitor;
  try {
    return (global.stage as Clutter.Stage).paint_to_content(new Mtk.Rectangle({ x, y, width, height }), global.display.get_monitor_scale(index),
      null, Clutter.PaintFlag.NO_CURSORS);
  } catch (error) {
    console.warn('G-OS : image de l’écran impossible', error);
    return null;
  }
}
