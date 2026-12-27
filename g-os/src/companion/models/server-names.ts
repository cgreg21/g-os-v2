/** Names and links of the companion server. No import: the server runs without the libraries of g-os. */

/** Above 1024, where the firewall of Fedora lets the local network in. */
export const PORT = 47820;

/** The name a received file gets: never a path, never a hidden file. */
export function safeName(name: string): string {
  const clean = name.replace(/[/\\\u0000-\u001f\u007f]/g, '_').replace(/^\.+/, '').trim();
  const dot = clean.lastIndexOf('.');
  const extension = dot > 0 && clean.length - dot <= 12 ? clean.slice(dot) : '';
  return (clean.slice(0, clean.length - extension.length).slice(0, 120) + extension) || 'fichier';
}

/** `name`, or `name (2)`, `name (3)`… before the extension, when it is taken. */
export function freeName(name: string, taken: (name: string) => boolean): string {
  if (!taken(name)) return name;
  const dot = name.lastIndexOf('.');
  const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  let index = 2;
  while (taken(`${base} (${index})${extension}`)) index += 1;
  return `${base} (${index})${extension}`;
}

/** What the QR code says: where g-os is, the fingerprint of its certificate, and a secret that works once. */
export const pairLink = (host: string, port: number, fingerprint: string, secret: string, name: string): string =>
  `gos://pair?h=${encodeURIComponent(host)}&p=${port}&f=${fingerprint}&s=${secret}&n=${encodeURIComponent(name)}`;
