import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const AVAHI = 'org.freedesktop.Avahi';

/**
 * Tells the local network where g-os is, so that the application finds it again when its address changes. Avahi forgets
 * it when this program ends. Without Avahi, the address of the QR code is the only one.
 */
export function announce(name: string, port: number, fingerprint: string): void {
  try {
    const bus = Gio.bus_get_sync(Gio.BusType.SYSTEM, null);
    const call = (path: string, type: string, method: string, parameters: GLib.Variant | null) =>
      bus.call_sync(AVAHI, path, `${AVAHI}.${type}`, method, parameters, null, Gio.DBusCallFlags.NONE, 2000, null);
    const [group] = call('/', 'Server', 'EntryGroupNew', null).deepUnpack() as [string];
    const id = new TextEncoder().encode(`id=${fingerprint}`);
    call(group, 'EntryGroup', 'AddService', new GLib.Variant('(iiussssqaay)',
      [-1, -1, 0, `G-OS ${name}`.slice(0, 60), '_g-os._tcp', '', '', port, [id]]));
    call(group, 'EntryGroup', 'Commit', null);
  } catch (error) {
    printerr('g-os companion:', error);
  }
}

/** The address of this computer on its network: the one it would use to go out. Nothing is sent. */
export function localAddress(): string {
  try {
    const socket = Gio.Socket.new(Gio.SocketFamily.IPV4, Gio.SocketType.DATAGRAM, Gio.SocketProtocol.UDP);
    socket.connect(Gio.InetSocketAddress.new_from_string('192.0.2.1', 9)!, null);
    const address = (socket.get_local_address() as Gio.InetSocketAddress).get_address().to_string();
    socket.close();
    return address;
  } catch {
    return ''; // No network.
  }
}
