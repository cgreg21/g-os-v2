import St from 'gi://St';
import {workWhileIdle} from '../../common/services/idle-work.ts';
import {findLook, type Look} from '../../common/services/style-looks.ts';
import {zoomClasses} from '../../widget-system/models/compact-view.ts';
import {widgetZoom} from '../models/magnification-wave.ts';

/** Time left to the Dock to settle after it is built, in ms. */
const DELAY = 1500;

/** The looks of a widget under the pointer: over the button, then over what it draws, pressed, and on the way out. */
const WIDGET_STATES: ReadonlyArray<Readonly<Record<'button' | 'body', Readonly<Record<string, boolean>>>>> = [
    {button: {hover: true}, body: {hover: false}},
    {button: {hover: true}, body: {hover: true}},
    {button: {hover: true, active: true}, body: {hover: true}},
    {button: {hover: false}, body: {hover: false}},
];

/** Makes the first pass of the pointer over the Dock as smooth as the next ones: its styles are found before. */
export function withDockRehearsal(Base) {
    return class extends Base {
        _queueDockRehearsal(screen) {
            const queue = () => workWhileIdle(screen.lifecycle.tasks, 'rehearsal', DELAY, () => this._rehearseDock(screen));
            if (!screen.rehearsed) {
                screen.rehearsed = true;
                // The styles are found again for another theme.
                screen.lifecycle.connect(St.ThemeContext.get_for_stage(global.stage), 'changed', queue);
            }
            queue();
        }

        * _rehearseDock(screen) {
            if (screen.disposed || !screen.dock)
                return;
            for (const button of screen.dock.get_children()) {
                // It may be gone since the last step.
                if (!screen.dock.get_children().includes(button))
                    continue;
                if (button.dockHighlight)
                    yield* this._rehearseDockWidget(screen, button);
                else if (button.dockFocusKey)
                    yield* this._rehearseDockButton(button);
            }
            // The first text asks for its font.
            screen.tooltip.ensure_style();
            screen.tooltip.get_preferred_width(-1);
        }

        /** The highlight follows the pointer: for a moment, the button has the style of before. */
        * _rehearseDockButton(button) {
            const rest = this._dockButtonStyle(false);
            const lit = this._dockButtonStyle(true);
            for (const [style, hover] of [[button.style, true], [lit, true], [lit, false], [rest, false]] as const)
                yield* findLook(button, actor => actor === button ? {style, states: {hover}} : undefined);
        }

        * _rehearseDockWidget(screen, button) {
            const body = button.dockWidgetBody;
            const largest = button.zoomDockWidget ? widgetZoom(screen.magnificationPeak ?? 1) : 1;
            for (let zoom = 1; zoom <= largest; zoom++) {
                for (const states of WIDGET_STATES) {
                    const looks = new Map<unknown, Look | null>([
                        [button, {states: states.button}],
                        [button.dockHighlight, {style: states.button.hover ? this._dockHighlight() : ''}],
                        [body, {states: states.body, classes: zoomClasses(body.style_class ?? '', zoom)}],
                        [button.dockStandIn, button.dockStandIn.visible ? {} : null],
                    ]);
                    yield* findLook(button, actor => looks.get(actor));
                }
            }
        }
    };
}
