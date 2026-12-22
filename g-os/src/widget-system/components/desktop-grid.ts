import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Component, computed, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type { Area } from '../models/instances.ts';
import {drawGrid} from '../services/chart-drawing.ts';

/**
 * The widget grid of one work area, drawn in the theme's foreground color at half opacity. In layout editing
 * mode the two centre lines of the work area are drawn in red: they are also snapping references.
 */
@Component({selector: 'g-os-desktop-grid', templateUrl: './desktop-grid.gtpl'})
export class DesktopGrid {
  readonly area = input.required<Area>();
  readonly cell = input(32);
  readonly centres = input(false);
  readonly draw = computed(() => drawGrid(this.cell(), this.centres()));
}

/** Draws the grid in the desktop layer. Destroy the returned actor to remove it. */
export function createDesktopGrid(area: Area, cell: number, centres = false): St.DrawingArea {
  const view = mountShellView(DesktopGrid, { area, cell, centres });
  const grid = view.view.node as St.DrawingArea;
  (Main.layoutManager as any)._backgroundGroup.add_child(grid);
  return grid;
}
