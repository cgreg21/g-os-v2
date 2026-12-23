import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { MonitorConstraint } from 'resource:///org/gnome/shell/ui/layout.js';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { MonitorWorkspaceSwitcherPopup, WorkspaceSwitcherPopup } from 'resource:///org/gnome/shell/ui/workspaceSwitcherPopup.js';
import { ResourceScope, signal } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { WORKSPACE_NAMES, readWorkspaces, withWorkspace, type NamedWorkspace } from '../../common/models/workspace-names.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { WorkspaceStrip } from '../components/workspace-strip.ts';
import { nameThumbnails } from './thumbnail-names.ts';
import { WorkspacePictures } from './workspace-pictures.ts';
import { pinPerWorkspace } from './workspace-pins.ts';

type Places = ReadonlyMap<number, Meta.Workspace>;
/** GNOME can be asked to keep an empty workspace for a time only: the longest one, in ms. It is asked again when it ends. */
const LONG = 0x7fffffff;

/** A workspace that is only crossed does not turn the concentration mode on or off, in ms. */
const SETTLE = 400;

/** Outside the service: locking the screen stops the extension, and the workspaces have to be the same after it. */
let kept: Places | null = null;

const workspaces = (): Meta.Workspace[] => {
  const manager = global.workspace_manager;
  return Array.from({ length: manager.n_workspaces }, (_, index) => manager.get_workspace_by_index(index)!);
};

/** Gives a name to the first workspaces: they stay when they are empty, and the name shows when one is entered. */
export class WorkspacesService implements Service {
  readonly named = signal<readonly NamedWorkspace[]>([]);
  /** Whether the workspace in use asks for the concentration mode. */
  readonly concentration = signal(false);
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private readonly injections = new InjectionManager();
  /** The workspace of each name, by identifier. */
  private places: Places = new Map();
  private popup: WorkspaceSwitcherPopup | null = null;
  private followPins = () => {};
  private pictures: WorkspacePictures | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const wm = Main.wm as any;
    const service = this;
    this.injections.overrideMethod(Object.getPrototypeOf(wm._workspaceTracker), '_checkWorkspaces', (original: any) => function (this: any) {
      service.keep();
      return original.call(this);
    } as any);
    // Dropped between two workspaces, a window gets a new one, and those after it move by one: the names would no longer fit.
    this.injections.overrideMethod(Object.getPrototypeOf(wm), 'insertWorkspace', (original: any) => function (this: any, position: number) {
      if (position >= service.named.get().length) original.call(this, position);
    } as any);
    this.injections.overrideMethod(MonitorWorkspaceSwitcherPopup.prototype, 'redisplay', (original) => function (this: MonitorWorkspaceSwitcherPopup, current) {
      const named = service.named.get();
      if (named.length === 0) return original.call(this, current);
      // Above the Dock, which GNOME does not know of.
      (this.get_constraints()[0] as MonitorConstraint).workArea = true;
      this._list.destroy_all_children();
      this._list.add_child(mountShellView(WorkspaceStrip, { named, count: global.workspace_manager.n_workspaces, current }).view.node);
    });
    nameThumbnails(this.injections, this.named);
    this.followPins = pinPerWorkspace(this.injections, () => this.inUse(), (id) => this.named.get().find((one) => one.id === id),
      (workspace, apps) => this.settings.setString(WORKSPACE_NAMES, JSON.stringify(withWorkspace(this.named.get(), { ...workspace, apps }))));
    this.pictures = new WorkspacePictures(this.injections, (workspace) => this.named.get()[workspace.index()]?.picture ?? '');
    this.settings.watch([WORKSPACE_NAMES], () => this.sync(), this.scope);
    // GNOME only shows its popup for the keyboard. It comes after this signal, and is then left alone.
    this.scope.connect(global.workspace_manager, 'active-workspace-changed', () => {
      this.followPins();
      this.pictures?.sync(true);
      this.tasks.idle('popup', () => this.announce());
      this.tasks.timeout('concentration', SETTLE, () => this.followConcentration());
    });
    this.places = kept ?? this.places;
    kept = null;
    this.sync();
  }

  stop(): void {
    this.tasks.destroy();
    this.scope.dispose();
    this.injections.clear();
    this.popup?.destroy();
    this.pictures = null;
    if (Main.sessionMode.currentMode === 'unlock-dialog') kept = this.places;
    else {
      this.release([...this.places.values()]);
      WorkspacePictures.release();
    }
    this.places = new Map();
    this.named.set([]);
    // Without the overrides, those of GNOME are back.
    this.followPins();
  }

  /** Reads the names, and moves the workspaces to the place of theirs. */
  private sync(): void {
    const manager = global.workspace_manager;
    const named = readWorkspaces(this.settings.string(WORKSPACE_NAMES));
    const before = this.places;
    this.named.set(named);
    this.keep();
    // A new name takes the first workspace without one.
    const followed = named.map(({ id }) => before.get(id));
    const free = workspaces().filter((workspace) => !followed.includes(workspace));
    const wanted = followed.map((workspace) => workspace && workspaces().includes(workspace) ? workspace : free.shift());
    wanted.forEach((workspace, index) => {
      if (workspace && workspaces()[index] !== workspace) manager.reorder_workspace(workspace, index);
    });
    this.places = new Map(named.flatMap(({ id }, index) => wanted[index] ? [[id, wanted[index]]] : []));
    const current = new Set(this.places.values());
    this.release([...before.values()].filter((workspace) => !current.has(workspace)));
    this.keep();
    this.followConcentration();
    this.followPins();
    this.pictures?.prepare([...new Set(named.map(({ picture }) => picture).filter(Boolean))]);
    this.pictures?.sync(false);
  }

  private inUse(): NamedWorkspace | undefined {
    return this.named.get()[global.workspace_manager.get_active_workspace_index()];
  }

  private followConcentration(): void {
    this.concentration.set(this.inUse()?.concentration ?? false);
  }

  /** Asks GNOME for as many workspaces as there are names, and not to remove them when they are empty. */
  private keep(): void {
    const { length } = this.named.get();
    if (!Meta.prefs_get_dynamic_workspaces()) return;
    const manager = global.workspace_manager;
    while (manager.n_workspaces < length) manager.append_new_workspace(false, global.get_current_time());
    for (const workspace of workspaces().slice(0, length) as any[]) if (!workspace._keepAliveId) (Main.wm as any).keepWorkspaceAlive(workspace, LONG);
  }

  /** Lets GNOME remove these workspaces when they are empty. */
  private release(released: readonly any[]): void {
    if (released.length === 0) return;
    for (const workspace of released) {
      if (workspace._keepAliveId) GLib.source_remove(workspace._keepAliveId);
      workspace._keepAliveId = 0;
    }
    (Main.wm as any)._workspaceTracker._queueCheckWorkspaces();
  }

  /** Shows the popup of GNOME, the way it does itself, when the pointer, a gesture or an application changed the workspace. */
  private announce(): void {
    const wm = Main.wm as any;
    if (this.named.get().length === 0 || wm._workspaceSwitcherPopup || Main.overview.visible || !(Main.sessionMode as any).hasWorkspaces) return;
    wm.blockWorkspaceUpdates();
    const popup = this.popup = wm._workspaceSwitcherPopup = new WorkspaceSwitcherPopup();
    popup.connect('destroy', () => {
      wm.unblockWorkspaceUpdates();
      wm._workspaceSwitcherPopup = null;
      wm._isWorkspacePrepended = false;
      this.popup = null;
    });
    popup.display(global.workspace_manager.get_active_workspace_index());
  }
}
