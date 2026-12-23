import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {readTime, timeText} from '../../common/models/day-time.ts';
import type {PrefsModel} from '../models/model.ts';

/** A time of the day, kept in minutes by a setting: "7:30" or "7h30", in red when it is not a time. */
@Component({selector: 'g-os-time-row', templateUrl: './time-row.gtpl'})
export class TimeRow {
    readonly m = input.required<PrefsModel>();
    readonly setting = input.required<string>();
    readonly title = input('');
    readonly failed = signal(false);
    private draft: string | null = null;

    text(): string {
        return timeText(this.m().s[this.setting()]);
    }

    write(text: string): void {
        this.draft = text;
        this.failed.set(false);
    }

    save(): void {
        const minutes = readTime(this.draft ?? this.text());
        this.failed.set(minutes === null);
        if (minutes !== null) this.m().s[this.setting()] = minutes;
    }
}
