import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type { Area } from '../models/instances.ts';

/** Opacity of the grid lines, relative to the theme's foreground color. */
const GRID_OPACITY = 0.5;

/**
 * The widget grid of one work area, drawn in the theme's foreground color at half opacity. In layout editing
 * mode the two centre lines of the work area are drawn in red: they are also snapping references.
 */
@Component({selector: 'g-os-desktop-grid', templateUrl: './desktop-grid.gtpl'})
export class DesktopGrid {
  readonly area = input.required<Area>();
  readonly cell = input(32);
  readonly centres = input(false);
  readonly refs = { area: (area: St.DrawingArea) => { area.connect('repaint', () => this.draw(area)); } };

  private draw(actor: St.DrawingArea): void {
    const { width, height } = this.area();
    const cell = this.cell();
    const context = actor.get_context();
    const color = actor.get_theme_node().get_foreground_color();
    context.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, (color.alpha / 255) * GRID_OPACITY);
    context.setLineWidth(1);
    for (let column = 0; column <= width; column += cell) {
      context.moveTo(column + 0.5, 0);
      context.lineTo(column + 0.5, height);
    }
    for (let row = 0; row <= height; row += cell) {
      context.moveTo(0, row + 0.5);
      context.lineTo(width, row + 0.5);
    }
    context.stroke();
    if (this.centres()) {
      context.setSourceRGBA(1, 0, 0, 1);
      context.setLineWidth(2);
      const centreX = Math.round(width / 2) + 0.5;
      const centreY = Math.round(height / 2) + 0.5;
      context.moveTo(centreX, 0);
      context.lineTo(centreX, height);
      context.moveTo(0, centreY);
      context.lineTo(width, centreY);
      context.stroke();
    }
    context.$dispose();
  }
}

/** Draws the grid in the desktop layer. Destroy the returned actor to remove it. */
export function createDesktopGrid(area: Area, cell: number, centres = false): St.DrawingArea {
  const view = mountShellView(DesktopGrid, { area, cell, centres });
  const grid = view.view.node as St.DrawingArea;
  (Main.layoutManager as any)._backgroundGroup.add_child(grid);
  return grid;
}
