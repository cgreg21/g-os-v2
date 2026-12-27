import St from 'gi://St';
import * as AppMenu from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {folderViewOptions} from '../../common/models/folder-views.ts';

/** Time left to the Dock to settle after it is built, in ms. */
const DELAY = 700;
/** Lines of a sample: the first, one in the middle and the last have styles of their own. */
const SAMPLE_LINES = 3;

/**
 * Makes the menus of the Dock before they are asked for, one at a time. `MenuStylesService` then styles them, so that a
 * folder opens the first time as fast as the next ones. A menu is filled again when it opens.
 */
export function withDockMenuPreparation(Base) {
    return class extends Base {
        _queueDockMenuPreparation(screen) {
            screen.lifecycle.tasks.timeout('prepare-menus', DELAY, () => {
                this._prepareAppMenu();
                this._prepareNextDockMenu(screen);
            });
        }

        _prepareNextDockMenu(screen) {
            const button = screen.dock?.get_children().find(item => item.prepareMenu && !item.folderMenu);
            if (screen.disposed || !button)
                return;
            button.prepareMenu();
            // Without a menu, the button would be found again.
            if (button.folderMenu)
                screen.lifecycle.tasks.idle('prepare-menus', () => this._prepareNextDockMenu(screen));
        }

        /** Fills the menu of a folder whose files are not read yet with as many items as it takes to have every style. */
        _fillSampleMenu(menu, folder, screen) {
            const {columns} = folderViewOptions(this._settings, 'grille', `folder:${folder.get_uri()}`);
            const files = Array.from({length: SAMPLE_LINES * columns}, (_file, index) =>
                ({name: `${index}`, uri: '', icon: null, isDirectory: false}));
            this._renderDockFolderMenu(menu, folder, files, screen);
        }

        /** GNOME makes the menu of an application at its first right click: this one, never shown, has the same styles. */
        _prepareAppMenu() {
            if (this._sampleAppMenu)
                return;
            const menu = this._sampleAppMenu = new AppMenu.AppMenu(Main.layoutManager.dummyCursor, St.Side.BOTTOM,
                // The options that GNOME gives to its icons; the types have an older name for the second one.
                {favoritesSection: true, showSingleWindows: true} as any);
            menu.actor.add_style_class_name('g-os-popup');
            const app = this._favorites.getFavorites()[0];
            if (app)
                menu.setApp(app);
            menu.actor.hide();
            Main.uiGroup.add_child(menu.actor);
            this._scope.add(() => {
                this._sampleAppMenu = null;
                menu.destroy();
            });
        }
    };
}
