import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, SystemDataService, requestJson } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { WidgetApiExtensions } from '../../widget-system/models/api-extensions.ts';
import { watchNextEvent } from './next-event.ts';
import { UtilityIndicatorService } from './utility-service.ts';
import { DataIndicatorService, readPanelSystemStats } from './data-indicators.ts';
import { createMonthCalendar } from '../components/month-calendar.ts';

/**
 * Data shared by the panel indicators and the widgets: anti-sleep, timers and Pomodoro (UtilityIndicatorService),
 * system statistics and weather (DataIndicatorService). It lives as long as g-os, not as long as one panel, and
 * gives widgets their sharedTimer, systemData, weather, nextEvent and monthCalendar.
 */
export class PanelDataService implements Service {
  private readonly scope = new ResourceScope();
  utility!: UtilityIndicatorService;
  data!: DataIndicatorService;

  constructor(private readonly settings: SettingsService, private readonly extensions: WidgetApiExtensions,
    private readonly clock: ClockService) {}

  start(): void {
    const utility = new UtilityIndicatorService({
      notify: (title: string, body: string) => Main.notify(title, body),
      notifyError: (title: string, body: string) => Main.notifyError(title, body),
    });
    this.utility = utility;
    this.scope.add(() => utility.destroy());
    const systemData = new SystemDataService({ GLib, readSystem: () => readPanelSystemStats(Gio, GLib.PRIORITY_DEFAULT) } as any);
    this.scope.add(() => systemData.destroy());
    const data = new DataIndicatorService({
      GLib, systemData,
      readSystem: () => readPanelSystemStats(Gio, GLib.PRIORITY_DEFAULT),
      requestJson: (url: string) => requestJson({ Gio, GLib, Soup } as any, url, 10),
    } as any);
    this.data = data;
    this.scope.add(() => data.destroy());
    this.settings.watch(['panel-show-caffeine'], () => {
      if (!this.settings.bool('panel-show-caffeine')) utility.setCaffeine(0);
    }, this.scope);

    const timer = {
      getState: () => utility.widgetTimer,
      subscribe: (callback: () => void) => utility.subscribe(callback),
      start: (minutes: number) => utility.startTimer(minutes),
      pause: () => utility.pauseTimer(),
      resume: () => utility.resumeTimer(),
      reset: () => utility.cancelTimer(),
    };
    this.extensions.provide('sharedTimer', () => timer, this.scope);
    this.extensions.provide('systemData', () => systemData as any, this.scope);
    this.extensions.provide('weather', (city, callback) => {
      const unsubscribe = data.subscribeWeather(city, callback);
      return { unsubscribe, read: () => ({ weather: data.weather, error: data.weatherError }) };
    }, this.scope);
    this.extensions.provide('nextEvent', (callback, viewScope) => watchNextEvent(this.clock, callback, viewScope), this.scope);
    this.extensions.provide('monthCalendar', (viewScope) => {
      const { calendar, dispose } = createMonthCalendar({ previousIcon: 'go-previous', nextIcon: 'go-next' });
      viewScope.add(dispose);
      return calendar;
    }, this.scope);
  }

  stop(): void {
    this.scope.dispose();
  }
}
