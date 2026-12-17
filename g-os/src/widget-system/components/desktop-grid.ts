import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type { Area } from '../models/instances.ts';

/** The widget grid of one work area, drawn in the theme's foreground color while widgets are being placed. */
@Component({selector: 'g-os-desktop-grid', templateUrl: './desktop-grid.gtpl'})
export class DesktopGrid {
  readonly area = input.required<Area>();
  readonly cell = input(32);
  readonly refs = { area: (area: St.DrawingArea) => { area.connect('repaint', () => this.draw(area)); } };

  private draw(actor: St.DrawingArea): void {
    const { width, height } = this.area();
    const context = actor.get_context();
    const color = actor.get_theme_node().get_foreground_color();
    context.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255);
    context.setLineWidth(1);
    for (let column = 0; column <= width; column += this.cell()) {
      context.moveTo(column + 0.5, 0);
      context.lineTo(column + 0.5, height);
    }
    for (let row = 0; row <= height; row += this.cell()) {
      context.moveTo(0, row + 0.5);
      context.lineTo(width, row + 0.5);
    }
    context.stroke();
    context.$dispose();
  }
}

/** Draws the grid in the desktop layer. Destroy the returned actor to remove it. */
export function createDesktopGrid(area: Area, cell: number): St.DrawingArea {
  const view = mountShellView(DesktopGrid, { area, cell });
  const grid = view.view.node as St.DrawingArea;
  (Main.layoutManager as any)._backgroundGroup.add_child(grid);
  return grid;
}
