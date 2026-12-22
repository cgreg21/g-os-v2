import type Adw from 'gi://Adw';

/** A page of the sidebar; its sections are shown one at a time, by a switcher when there are several. */
export interface SectionedPage {
    readonly name: string;
    readonly title: string;
    readonly icon: string;
    /** Its settings have no effect while the Dock is hidden. */
    readonly needsDock?: boolean;
    readonly sections: readonly Adw.PreferencesPage[];
}
