import Gtk from 'gi://Gtk?version=4.0';
import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {newRule, type AppRule} from '../../common/models/app-rules.ts';
import {MAX_WORKSPACES, workspaceText, type NamedWorkspace} from '../../common/models/workspace-names.ts';

/** The moments of a rule, in short. */
const MOMENTS = ['Ouverte', 'Au premier plan', 'En plein écran'];
const UNCHANGED = 'Ne pas changer';
/** Between two volumes of the list, in percent. */
const STEP = 10;

/** What g-os does with an application. */
@Component({selector: 'g-os-app-rule-form', templateUrl: './app-rule-form.gtpl'})
export class AppRuleForm {
    readonly rule = input.required<AppRule>();
    readonly named = input<readonly NamedWorkspace[]>([]);
    readonly value = signal(newRule(''));
    readonly moments = Gtk.StringList.new(MOMENTS);
    readonly workspaces = computed(() => Gtk.StringList.new([UNCHANGED,
        ...Array.from({length: MAX_WORKSPACES}, (_, index) => workspaceText(this.named(), index + 1))]));
    readonly volumes = Gtk.StringList.new([UNCHANGED, 'Muet', ...Array.from({length: 100 / STEP}, (_, index) => `${(index + 1) * STEP} %`)]);

    onInit(): void {
        this.value.set(this.rule());
    }

    /** The first choice leaves the volume as it is, and the second one is zero. */
    volumeIndex(): number {
        const {volume} = this.value.get();
        return volume < 0 ? 0 : Math.round(volume / STEP) + 1;
    }

    setVolume(index: number): void {
        this.set('volume', index === 0 ? -1 : (index - 1) * STEP);
    }

    set<Key extends keyof AppRule>(key: Key, value: AppRule[Key]): void {
        this.value.set({...this.value.get(), [key]: value});
    }
}
