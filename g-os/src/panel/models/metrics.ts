import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { applyPanelButtonMetrics, calculatePanelButtonMetrics, calculatePanelLabelFontSize } from './panel-button-metrics.js';
import { isTransparentBackground } from '../../common/services/transparent-background.js';
import type { PanelBar } from '../services/panel-bar.js';
import { createPanelBox } from '../components/panel-frame.js';
import { RoundedBackdrop } from '../../core/services/rounded-backdrop.js';

/** Value of the "Thème" choice of panel-background-mode: the bar takes the theme's background. */
export const PANEL_BACKGROUND_THEME = 0;

/** Height, paddings, spacing and text size of the bar and of all its buttons, from the panel-* settings. */
export function applyMetrics(bar: PanelBar): void {
  const settings = bar.deps.settings;
  const height = settings.int('panel-height');
  const horizontalPadding = settings.int('panel-padding-horizontal');
  const verticalPadding = Math.min(settings.int('panel-padding-vertical'), Math.max(0, Math.floor((height - 22) / 2)));
  const metrics = calculatePanelButtonMetrics({
    panelHeight: height, panelVerticalPadding: verticalPadding, buttonPadding: settings.int('panel-icon-padding'),
    itemSpacing: settings.int('panel-item-spacing'), textScale: settings.int('panel-text-scale'),
  });
  bar.panel.set_height(height);
  const labelWidth = Math.max(48, bar.screen.width - 360 - horizontalPadding * 2);
  const appFontSize = calculatePanelLabelFontSize(metrics.fontSize, bar.appLabel.text?.length ?? 0, labelWidth);
  bar.metrics = metrics;
  let background = '';
  if (bar.blurTheme) {
    const node = bar.blurTheme.get_theme_node();
    const color = node.get_background_color();
    const blur = bar.panel.get_effect('g-os-panel-blur') as InstanceType<typeof RoundedBackdrop> | null;
    if (blur) {
      blur.enabled = !isTransparentBackground(node, St.GradientType.NONE);
      blur.cornerRadii = [St.Corner.TOPLEFT, St.Corner.TOPRIGHT, St.Corner.BOTTOMLEFT, St.Corner.BOTTOMRIGHT]
        .map((corner) => node.get_border_radius(corner)) as [number, number, number, number];
    }
    const alpha = Math.min(color.alpha / 255, 0.72);
    background = ` background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha});`;
  }
  bar.panel.set_style(`padding: ${verticalPadding}px ${horizontalPadding}px; spacing: ${metrics.itemSpacing}px;${background}`);
  bar.appLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
  bar.clock.set_style(`font-size: ${metrics.fontSize}px; padding: 0;`);
  for (const button of bar.sized) applyPanelButtonMetrics(button, metrics);
  // The application label is the only width-constrained text: its fit comes after the shared button metrics.
  bar.appLabel.set_style(`font-size: ${appFontSize}px; max-width: ${labelWidth}px; padding: 0;`);
  for (const { content } of bar.zones?.values() ?? []) content.set_style(`spacing: ${metrics.itemSpacing}px;`);
  if (bar.globalMenuBox) {
    bar.globalMenuBox.y_align = Clutter.ActorAlign.FILL;
    bar.globalMenuBox.set_style(`font-size: ${metrics.fontSize}px; spacing: ${metrics.itemSpacing}px;`);
    for (const button of bar.globalMenuBox.get_children()) applyPanelButtonMetrics(button, metrics);
  }
}

/**
 * "Flou de la barre": a blur effect behind the bar. An invisible actor with the bar's style classes reads the
 * theme background, so the bar keeps the theme color with some transparency.
 */
export function setupBlur(bar: PanelBar): void {
  const settings = bar.deps.settings;
  if (!settings.bool('panel-blur')) return;
  const theme = createPanelBox({ styleClass: bar.panel.get_style_class_name() ?? '', visible: false });
  Main.uiGroup.add_child(theme);
  bar.blurTheme = theme;
  bar.scope.add(() => theme.destroy());
  const scale = St.ThemeContext.get_for_stage(global.stage as any);
  const effect = new RoundedBackdrop();
  effect.blurRadius = settings.int('panel-blur-radius') * scale.scale_factor;
  bar.panel.add_effect_with_name('g-os-panel-blur', effect);
  const scaleId = scale.connect('notify::scale-factor', () => {
    effect.blurRadius = settings.int('panel-blur-radius') * scale.scale_factor;
    effect.queue_repaint();
  });
  bar.scope.add(() => scale.disconnect(scaleId));
  theme.connect('style-changed', () => applyMetrics(bar));
}
