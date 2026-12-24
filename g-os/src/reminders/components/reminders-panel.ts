import {Component, input, output} from 'gnome-extension-framework/runtime';
import type {ReminderList} from '../models/reminder-list.ts';

/** The field of a new reminder, the moment found in it, and the reminders to come. */
@Component({selector: 'g-os-reminders-panel', templateUrl: './reminders-panel.gtpl'})
export class RemindersPanel {
    readonly list = input.required<ReminderList>();
    /** What the field already says when the window opens. */
    readonly sentence = input('');
    readonly removed = output<number>();
    readonly width = 480;
}
