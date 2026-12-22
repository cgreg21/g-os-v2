import Clutter from 'gi://Clutter';
import St from 'gi://St';

/** The background of a top bar widget: as tall as the bar item, with the widget centred in it. */
export function createTopbarSurface(widget: St.Widget): St.Bin {
  widget.y_align = Clutter.ActorAlign.CENTER;
  return new St.Bin({ child: widget });
}
