/** Where the reminders of iCloud stand, as one word in the settings, and what the user reads about it. */
export const ICLOUD = 'reminders-icloud';
export const ICLOUD_STATE = 'reminders-icloud-state';
/** The folder of the bridge, in the data of the user. */
export const ICLOUD_FOLDER = ['g-os', 'icloud'] as const;

const TEXTS: Readonly<Record<string, string>> = {
  connected: 'Synchronisés avec la liste « g-os » de l’app Rappels.',
  login: 'La connexion est à refaire.',
  access: 'Apple attend votre accord : iPhone, Réglages, votre nom, iCloud, accès aux données sur le Web. Reconnectez-vous ensuite.',
  list: 'Créez une liste nommée « g-os » dans l’app Rappels de l’iPhone.',
  network: 'iCloud ne répond pas. Nouvel essai dans quelques minutes.',
  failed: 'La synchronisation n’a pas abouti. Nouvel essai plus tard ; vos rappels restent ici.',
};

export const stateText = (state: string): string => TEXTS[state] ?? 'Connectez votre compte Apple dans un terminal. Votre mot de passe n’est pas gardé.';

/** Trying again would not help, and Apple could lock the account. */
export const needsUser = (state: string): boolean => state === 'login' || state === 'access';

const PERIOD = 5;

/** The minutes until the next exchange: longer and longer while iCloud fails. */
export const waitAfter = (failures: number): number => Math.min(60, PERIOD * 2 ** failures);
