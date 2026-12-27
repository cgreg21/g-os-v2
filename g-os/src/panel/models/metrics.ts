import St from 'gi://St';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { applyPanelButtonMetrics, calculatePanelButtonMetrics, calculatePanelLabelFontSize } from './panel-button-metrics.js';
import { panelFontStyle, panelShadowStyle, panelTextShadowStyle, withPanelTextShadow } from './panel-shadow.js';
import { isTransparentBackground } from '../../common/services/transparent-background.js';
import type { PanelBar } from '../services/panel-bar.js';
import { createPanelBox } from '../components/panel-frame.js';
import { RoundedBackdrop } from '../../core/services/rounded-backdrop.js';
import { edgeBorderStyle } from '../../common/models/edge-border.js';
import { customColorCss, parseCustomColor, type CustomColor } from '../../common/services/custom-color.js';

/** Values of panel-background-mode: the theme's background, no background, or the chosen colour. */
export const PANEL_BACKGROUND_THEME = 0;
export const PANEL_BACKGROUND_TRANSPARENT = 1;
export const PANEL_BACKGROUND_CUSTOM = 2;

/** Height, paddings, spacing and text size of the bar and of all its buttons, from the panel-* settings. */
export function applyMetrics(bar: PanelBar): void {
  const settings = bar.deps.settings;
  const height = settings.int('panel-height');
  const horizontalPadding = settings.int('panel-padding-horizontal');
  const verticalPadding = Math.min(settings.int('panel-padding-vertical'), Math.max(0, Math.floor((height - 22) / 2)));
  const textShadowed = settings.bool('panel-text-shadow');
  const textShadow = panelTextShadowStyle(textShadowed);
  // The border takes its place from the padding of the bar, then from the one of the buttons: the texts and the icons
  // only shrink when both are used up.
  const buttonPadding = settings.int('panel-icon-padding');
  const border = settings.bool('panel-show-border') ? settings.int('panel-border-width') : 0;
  const edge = Math.max(verticalPadding, border - buttonPadding);
  const borderOverlap = Math.max(0, border - edge);
  const fontFamily = panelFontStyle(settings.string('panel-font'));
  const metrics = { textShadow, fontFamily, borderOverlap, ...calculatePanelButtonMetrics({
    panelHeight: height, panelVerticalPadding: edge, buttonPadding,
    itemSpacing: settings.int('panel-item-spacing'), textScale: settings.int('panel-text-scale'),
  }) };
  bar.panel.set_height(height);
  const labelWidth = Math.max(48, bar.screen.width - 360 - horizontalPadding * 2);
  bar.metrics = metrics;
  bar.titleCap = labelWidth;
  const mode = settings.int('panel-background-mode');
  const radius = Math.max(0, settings.int('panel-border-radius'));
  // Theme: the theme's colour (read from the hidden copy), faded a little. Custom: the chosen colour, or the theme's
  // when none is valid. Transparent: no fill at all.
  const themeNode = bar.blurTheme?.get_theme_node() ?? null;
  const color = themeNode?.get_background_color();
  const themeColor: CustomColor | null = color
    ? { red: color.red, green: color.green, blue: color.blue, alpha: color.alpha }
    : null;
  let fill: CustomColor | null = null;
  if (mode === PANEL_BACKGROUND_THEME && themeColor)
    fill = { ...themeColor, alpha: Math.min(themeColor.alpha, Math.round(0.72 * 255)) };
  else if (mode === PANEL_BACKGROUND_CUSTOM)
    fill = parseCustomColor(settings.string('panel-background-color')) ?? themeColor;
  const background = fill ? ` background-color: ${customColorCss(fill)};` : '';
  const corners = ` border-radius: ${radius}px;`;
  const blur = bar.panel.get_effect('g-os-panel-blur') as RoundedBackdrop | null;
  if (blur) {
    blur.enabled = mode === PANEL_BACKGROUND_THEME && themeNode
      ? !isTransparentBackground(themeNode, St.GradientType.NONE)
      : !!fill && fill.alpha > 0;
    const corner = radius * St.ThemeContext.get_for_stage(global.stage as any).scale_factor;
    blur.cornerRadii = [corner, corner, corner, corner];
  }
  bar.panel.set_style(`padding: ${Math.max(0, edge - border)}px ${Math.max(0, horizontalPadding - border)}px; spacing: ${metrics.itemSpacing}px;${background}${corners} ${edgeBorderStyle(border > 0, border, settings.string('panel-border-color'))} ${panelShadowStyle(settings.bool('panel-shadow'))}`);
  bar.appLabel.clutter_text.ellipsize = Pango.EllipsizeMode.END;
  bar.clock.set_style(`font-size: ${metrics.fontSize}px; ${fontFamily} padding: 0; ${textShadow}`);
  for (const button of bar.sized) applyPanelButtonMetrics(button, metrics);
  // The application label is the only width-constrained text: its fit comes after the shared button metrics.
  styleAppLabel(bar);
  for (const { content } of bar.zones?.values() ?? []) content.set_style(`spacing: ${metrics.itemSpacing}px;`);
  if (bar.globalMenuBox) {
    bar.globalMenuBox.y_align = Clutter.ActorAlign.FILL;
    bar.globalMenuBox.set_style(`font-size: ${metrics.fontSize}px; ${fontFamily} spacing: ${metrics.itemSpacing}px;`);
    for (const button of bar.globalMenuBox.get_children()) applyPanelButtonMetrics(button, metrics);
  }
  applyTextShadow(bar.panel, textShadowed);
  bar.room.queue();
}

/** The application title: smaller when its text is very long, and cut when the bar is short of room. */
export function styleAppLabel(bar: PanelBar): void {
  const { metrics, titleCap, titleRoom, appLabel } = bar;
  if (!metrics) return;
  const size = calculatePanelLabelFontSize(metrics.fontSize, appLabel.text?.length ?? 0, titleCap);
  appLabel.set_style(`font-size: ${size}px; ${metrics.fontFamily} max-width: ${titleRoom ?? titleCap}px; padding: 0; ${metrics.textShadow}`);
}

/** Gives every text of the bar the shadow of `panel-text-shadow`, native items and widgets included. */
function applyTextShadow(actor: Clutter.Actor, enabled: boolean): void {
  for (const child of actor.get_children()) {
    // A widget with its own text shadow option keeps it when the bar has none.
    const shadowed = enabled || Boolean((child as St.Widget).has_style_class_name?.('g-os-widget-text-shadow'));
    if (child instanceof St.Label) child.set_style(withPanelTextShadow(child.get_style() ?? '', shadowed));
    applyTextShadow(child, shadowed);
  }
}

/**
 * "Flou de la barre": a blur effect behind the bar. An invisible actor with the bar's style classes reads the
 * theme background, so the bar keeps the theme color with some transparency. Called again, it follows the settings.
 */
export function setupBlur(bar: PanelBar): void {
  const settings = bar.deps.settings;
  bar.blurScope?.dispose();
  bar.blurScope = null;
  if (!settings.bool('panel-blur')) return;
  const scope = new ResourceScope();
  bar.blurScope = scope;
  const theme = createPanelBox({ styleClass: bar.panel.get_style_class_name() ?? '', visible: false });
  Main.uiGroup.add_child(theme);
  bar.blurTheme = theme;
  scope.add(() => {
    bar.blurTheme = null;
    theme.destroy();
  });
  const scale = St.ThemeContext.get_for_stage(global.stage as any);
  const effect = new RoundedBackdrop();
  effect.blurRadius = settings.int('panel-blur-radius') * scale.scale_factor;
  bar.panel.add_effect_with_name('g-os-panel-blur', effect);
  scope.add(() => bar.panel.remove_effect(effect));
  const scaleId = scale.connect('notify::scale-factor', () => {
    effect.blurRadius = settings.int('panel-blur-radius') * scale.scale_factor;
    effect.queue_repaint();
  });
  scope.add(() => scale.disconnect(scaleId));
  scope.connect(theme, 'style-changed', () => applyMetrics(bar));
}
