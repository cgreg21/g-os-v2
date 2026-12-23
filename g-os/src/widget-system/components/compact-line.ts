import {Component, effect} from 'gnome-extension-framework/runtime';
import {CompactBase} from './compact-base.ts';
import {createScrollingLabel} from './scrolling-label.ts';

/** The line of a widget in the top bar: its button, its pictures, a text and a quieter one. */
@Component({selector: 'g-os-compact-line', templateUrl: './compact-line.gtpl'})
export class CompactLine extends CompactBase {
    readonly title = createScrollingLabel();
    readonly detail = createScrollingLabel();

    onInit(): void {
        effect(() => this.title.setText(this.view.get().title ?? ''));
        effect(() => this.detail.setText(this.view.get().detail ?? ''));
    }

    textStyle(): string {
        const {textWidth} = this.view.get();
        return textWidth ? `min-width: ${textWidth}px;` : '';
    }
}
