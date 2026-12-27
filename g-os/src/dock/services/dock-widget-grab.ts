import St from 'gi://St';
import {createTaskScheduler} from 'gnome-extension-framework/ui';

/**
 * Prepares the grab of a Dock widget. The Shell takes the pointer from the button, then the magnification leaves: each step
 * would compute the style of all that the widget draws, for looks that are never seen. Its content is out of sight
 * meanwhile, and has its style computed once, at rest. The returned function shows it again.
 */
export function holdWidgetAtGrab(button): () => void {
    const content = button.dockWidgetType ? button.get_child() : null;
    const gesture = content && button.get_actions().find(action => action instanceof St.DndStartGesture);
    if (!gesture)
        return () => {};
    const tasks = createTaskScheduler();
    const show = () => {
        tasks.cancel('show');
        content.show();
    };
    gesture.connect('may-recognize', () => {
        content.hide();
        // The drag may not begin after all.
        tasks.idleOnce('show', show);
        return true;
    });
    content.connect('destroy', () => tasks.destroy());
    return show;
}
