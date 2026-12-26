import Gio from 'gi://Gio';
import { dbusProxy, ResourceScope } from 'gnome-extension-framework/runtime';

const NAME = 'net.hadess.SensorProxy';
const PATH = '/net/hadess/SensorProxy';
const XML = `<node><interface name="${NAME}">
<property name="HasAccelerometer" type="b" access="read"/>
<property name="AccelerometerOrientation" type="s" access="read"/>
</interface></node>`;

/** The motion sensor of the computer, read by iio-sensor-proxy. It only works while someone claims it. */
export class OrientationSensor {
  private readonly scope = new ResourceScope();
  private proxy: Gio.DBusProxy | null = null;
  private wanted = false;

  constructor(private readonly changed: () => void) {
    const { DO_NOT_AUTO_START, GET_INVALIDATED_PROPERTIES } = Gio.DBusProxyFlags;
    dbusProxy<Gio.DBusProxy>(Gio, {
      bus: 'system', name: NAME, path: PATH, xml: XML, flags: DO_NOT_AUTO_START | GET_INVALIDATED_PROPERTIES,
    }, this.scope).then((proxy) => {
      this.proxy = proxy;
      this.scope.connect(proxy, 'g-properties-changed', () => changed());
      this.scope.connect(proxy, 'notify::g-name-owner', () => {
        // Started again, it has forgotten who claimed it.
        if (this.wanted) this.call('ClaimAccelerometer');
        changed();
      });
      if (this.wanted) this.call('ClaimAccelerometer');
      changed();
    }).catch((error) => {
      if (!this.scope.disposed) console.warn('G-OS : capteur de mouvement illisible', error);
    });
  }

  get present(): boolean {
    return this.read('HasAccelerometer') === true;
  }

  /** The side that is up, or "undefined". */
  get side(): string {
    return String(this.read('AccelerometerOrientation') ?? 'undefined');
  }

  claim(wanted: boolean): void {
    if (this.wanted === wanted) return;
    this.wanted = wanted;
    this.call(wanted ? 'ClaimAccelerometer' : 'ReleaseAccelerometer');
  }

  destroy(): void {
    this.claim(false);
    this.scope.dispose();
    this.proxy = null;
  }

  private read(property: string): unknown {
    return this.proxy?.get_name_owner() ? this.proxy.get_cached_property(property)?.unpack() : undefined;
  }

  /** Through the bus: the answer to the last call comes after the proxy is gone. */
  private call(method: string): void {
    const { proxy } = this;
    if (!proxy?.get_name_owner()) return;
    proxy.get_connection().call(NAME, PATH, NAME, method, null, null, Gio.DBusCallFlags.NO_AUTO_START, -1, null, (bus, result) => {
      try {
        bus!.call_finish(result);
      } catch (error) {
        console.warn(`G-OS : capteur de mouvement, ${method}`, error);
      }
    });
  }
}
