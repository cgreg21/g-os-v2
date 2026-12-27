import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

/** The certificate of this computer, made once. The application knows it by its fingerprint, read in the QR code. */
export function readCertificate(folder: string): Gio.TlsCertificate {
  const [certificate, key] = [`${folder}/certificate.pem`, `${folder}/key.pem`];
  if (!GLib.file_test(certificate, GLib.FileTest.EXISTS) || !GLib.file_test(key, GLib.FileTest.EXISTS)) {
    // Only the user may read the key.
    GLib.mkdir_with_parents(folder, 0o700);
    GLib.chmod(folder, 0o700);
    const process = Gio.Subprocess.new(['openssl', 'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
      '-days', '7300', '-subj', '/CN=g-os', '-keyout', key, '-out', certificate], Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_PIPE);
    const [, , errors] = process.communicate_utf8(null, null);
    if (!process.get_successful()) throw new Error(`Certificat impossible à créer : ${errors?.trim()}`);
    GLib.chmod(key, 0o600);
  }
  return Gio.TlsCertificate.new_from_files(certificate, key);
}

/** The SHA-256 of the certificate, in hexadecimal. */
export function fingerprintOf(certificate: Gio.TlsCertificate): string {
  return GLib.compute_checksum_for_bytes(GLib.ChecksumType.SHA256, new GLib.Bytes(certificate.certificate as unknown as Uint8Array))!;
}

export const hashOf = (text: string): string => GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, text, -1)!;

/** A secret of 256 bits, in hexadecimal. */
export function randomSecret(): string {
  const stream = Gio.File.new_for_path('/dev/urandom').read(null);
  const bytes = stream.read_bytes(32, null).toArray();
  stream.close(null);
  if (bytes.length !== 32) throw new Error('/dev/urandom');
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
