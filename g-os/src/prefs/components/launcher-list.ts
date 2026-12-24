import {Component, computed, inject, input, model} from 'gnome-extension-framework/runtime';
import {LAUNCHER_LIMIT, raiseLauncher, readLaunchers, writeLaunchers, type Launcher, type LauncherKind} from '../../common/models/launchers.ts';
import {editLauncher, launcherLook, newLauncher} from '../services/launchers.ts';
import {PREFS_MODEL} from '../services/prefs-token.ts';

/** The things to open of a widget: applications, folders, sites and commands, in their order. */
@Component({selector: 'g-os-launcher-list', templateUrl: './launcher-list.gtpl'})
export class LauncherList {
    readonly title = input('');
    /** The list as it is stored. */
    readonly value = model('');
    private readonly prefs = inject(PREFS_MODEL);
    private readonly launchers = computed(() => readLaunchers(this.value()));
    readonly items = computed(() => this.launchers().map(launcherLook));

    subtitle(): string {
        const count = this.launchers().length;
        return this.isFull() ? `${count} raccourcis, le maximum` : count > 1 ? `${count} raccourcis` : count ? '1 raccourci' : 'Aucun raccourci';
    }

    isFull(): boolean {
        return this.launchers().length >= LAUNCHER_LIMIT;
    }

    add(kind: LauncherKind): void {
        newLauncher(this.prefs, kind, launcher => this.write([...this.launchers(), launcher]));
    }

    edit(index: number): void {
        editLauncher(this.prefs, this.launchers()[index]!, launcher => this.write(this.launchers().map((other, place) => place === index ? launcher : other)));
    }

    raise(index: number): void {
        this.write(raiseLauncher(this.launchers(), index));
    }

    remove(index: number): void {
        this.write(this.launchers().filter((_, place) => place !== index));
    }

    private write(launchers: readonly Launcher[]): void {
        this.value.set(writeLaunchers(launchers));
    }
}
