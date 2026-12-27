import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {
  cleanName, freeName, mergeState, profileText, readProfile, SESSION_KEYS, STATE_KEY, stateOf, type Profile, type ProfileContent, type ProfileSettings,
} from '../models/profile.ts';
import { SettingsBatch } from '../../common/services/settings-batch.ts';
import { GioFileSystem } from '../../widget-system/services/gio-file-system.ts';

const MAX_BYTES = 4 * 1024 * 1024;

/** The current configuration: every key that does not have its default value. */
export function currentSettings(settings: Gio.Settings): ProfileSettings {
  const values: Record<string, string> = {};
  for (const key of settings.settings_schema.list_keys()) {
    if (SESSION_KEYS.has(key)) continue;
    const value = settings.get_value(key);
    if (!value.equal(settings.get_default_value(key)!)) values[key] = value.print(false);
  }
  if (values[STATE_KEY]) {
    const state = stateOf(settings.get_string(STATE_KEY), settings.get_string('widget-instances'));
    values[STATE_KEY] = new GLib.Variant('s', state).print(false);
  }
  return values;
}

/**
 * Gives g-os the configuration of a profile. Unknown keys, values this version refuses and locked keys are
 * left as they are. Returns how many values of the profile were left out.
 */
export function applySettings(settings: Gio.Settings, profile: ProfileSettings): number {
  const schema = settings.settings_schema;
  const batch = new SettingsBatch(settings);
  let ignored = Object.keys(profile).filter((key) => !schema.has_key(key)).length;
  for (const key of schema.list_keys()) {
    if (SESSION_KEYS.has(key)) continue;
    const text = profile[key];
    if (!settings.is_writable(key)) {
      if (text !== undefined) ignored += 1;
      continue;
    }
    if (text === undefined) {
      // The content of the widgets is kept: it comes back with them.
      if (key !== STATE_KEY) batch.reset(key);
      continue;
    }
    try {
      const info = schema.get_key(key);
      const value = GLib.Variant.parse(info.get_value_type(), text, null, null);
      if (!info.range_check(value)) throw new Error(`Valeur refusée : ${key}`);
      if (key === STATE_KEY) batch.set(key, new GLib.Variant('s', mergeState(value.unpack() as string, settings.get_string(key))));
      else batch.set(key, value);
    } catch {
      ignored += 1;
    }
  }
  batch.apply();
  return ignored;
}

/** The profiles of the user, one JSON file each, shared by the Shell and the preferences. An export is the same file. */
export class ProfileStore {
  private readonly files = new GioFileSystem();

  constructor(private readonly directory = GLib.build_filenamev([GLib.get_user_config_dir(), 'g-os', 'profiles'])) {}

  /** The readable profiles, by name. */
  list(): Profile[] {
    if (!this.files.exists(this.directory)) return [];
    return this.files.list(this.directory).filter(({ name, type }) => type === 'file' && name.endsWith('.json')).flatMap(({ name }) => {
      try {
        return [{ id: name, ...this.read(Gio.File.new_for_path(this.path(name))) }];
      } catch {
        return [];
      }
    }).sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Adds a profile, with another name when its own is taken. */
  add({ name, settings }: ProfileContent): Profile {
    const profile = { id: `${GLib.uuid_string_random()}.json`, name: freeName(cleanName(name), this.list().map((other) => other.name)), settings };
    this.write(profile);
    return profile;
  }

  write(profile: Profile): void {
    this.files.makeDirectory(this.directory);
    this.files.writeTextAtomic(this.path(profile.id), profileText(profile));
  }

  remove(profile: Profile): void {
    this.files.remove(this.path(profile.id));
  }

  /** Reads a file chosen by the user. */
  read(file: Gio.File): ProfileContent {
    if (file.query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null).get_size() > MAX_BYTES) throw new Error('Ce fichier est trop volumineux');
    return readProfile(new TextDecoder().decode(file.load_contents(null)[1]));
  }

  /** Writes a profile in a file chosen by the user. */
  export(profile: ProfileContent, file: Gio.File): void {
    file.replace_contents(new TextEncoder().encode(profileText(profile)), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
  }

  private path(id: string): string {
    return GLib.build_filenamev([this.directory, id]);
  }
}
