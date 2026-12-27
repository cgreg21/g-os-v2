import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import { openLocation } from '../../core/services/apps.ts';

const { DISMISSED, EXPIRED, SOURCE_CLOSED } = MessageTray.NotificationDestroyedReason;
const PHONE = 'phone-symbolic';

export interface PhoneNotice {
  readonly key: string;
  readonly app: string;
  readonly title: string;
  readonly text: string;
}

/** The notifications of the phones, and those of the received files. */
export class CompanionNotices {
  private readonly sources = new Map<string, MessageTray.Source>();
  private readonly shown = new Map<string, MessageTray.Notification>();

  /** `dismissed`: the user has closed on the computer a notification of the phone. */
  constructor(private readonly dismissed: (device: string, key: string) => void) {}

  show(device: string, name: string, { key, app, title, text }: PhoneNotice): void {
    const id = `${device} ${key}`;
    const heading = [app, title].filter(Boolean).join(' · ');
    const known = this.shown.get(id);
    if (known) {
      // An application often repeats itself: only a new text is worth a banner.
      if (known.title === heading && known.body === text) return;
      known.set({ title: heading, body: text });
      known.acknowledged = false;
      this.source(device, name).addNotification(known);
      return;
    }
    const source = this.source(device, name);
    const notification = new MessageTray.Notification({ source, title: heading, body: text, iconName: PHONE });
    this.shown.set(id, notification);
    notification.connect('destroy', (_notification, reason) => {
      this.shown.delete(id);
      if (reason === DISMISSED) this.dismissed(device, key);
    });
    source.addNotification(notification);
  }

  gone(device: string, key: string): void {
    this.shown.get(`${device} ${key}`)?.destroy(EXPIRED);
  }

  received(device: string, name: string, path: string): void {
    const file = Gio.File.new_for_path(path);
    const source = this.source(device, name);
    const notification = new MessageTray.Notification({ source, title: 'Fichier reçu', body: file.get_basename() ?? '', iconName: 'folder-download-symbolic' });
    notification.addAction('Ouvrir', () => openLocation(file.get_uri()));
    notification.addAction('Dossier', () => openLocation(file.get_parent()!.get_uri()));
    source.addNotification(notification);
  }

  dispose(): void {
    for (const source of [...this.sources.values()]) source.destroy(SOURCE_CLOSED);
  }

  private source(device: string, title: string): MessageTray.Source {
    const known = this.sources.get(device);
    if (known) return known;
    const source = new MessageTray.Source({ title, iconName: PHONE });
    source.connect('destroy', () => this.sources.delete(device));
    this.sources.set(device, source);
    Main.messageTray.add(source);
    return source;
  }
}
