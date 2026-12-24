import {Component, input, signal} from 'gnome-extension-framework/runtime';

/** The dots at the edge of a stack of widgets, one for each: a click shows its widget. */
@Component({selector: 'g-os-stack-dots', templateUrl: './stack-dots.gtpl'})
export class StackDots {
    readonly onChoose = input.required<(index: number) => void>();
    /** The names of the widgets, read by a screen reader. */
    readonly names = signal<readonly string[]>([]);
    readonly shown = signal(0);
}
