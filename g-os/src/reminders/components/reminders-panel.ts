import {Component, input, output} from 'gnome-extension-framework/runtime';
import type {ReminderList} from '../models/reminder-list.ts';

export const REMINDERS_WIDTH = 480;

/** The field of a new reminder, the moment found in it, and the reminders to come. */
@Component({selector: 'g-os-reminders-panel', templateUrl: './reminders-panel.gtpl'})
export class RemindersPanel {
    readonly list = input.required<ReminderList>();
    readonly removed = output<number>();
    readonly width = REMINDERS_WIDTH;
}
