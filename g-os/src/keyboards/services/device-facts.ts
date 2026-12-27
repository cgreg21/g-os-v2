import Clutter from 'gi://Clutter';
import { readText } from '../../widget-details/services/read-text.ts';
import type { DeviceFacts } from '../models/keyboards.ts';

/** What the Shell and the kernel say of an input device, or null for one that is not hardware or not a keyboard. */
export function deviceFacts(device: any): DeviceFacts | null {
  const capabilities = device.get_capabilities();
  const node = /^\/dev\/input\/(event\d+)$/.exec(device.get_device_node() ?? '')?.[1];
  if (!node || !(capabilities & Clutter.InputCapabilities.KEYBOARD)) return null;
  return {
    name: device.get_device_name() ?? '', vendor: device.get_vendor_id(), product: device.get_product_id(),
    keys: readText(`/sys/class/input/${node}/device/capabilities/key`),
    pointer: Boolean(capabilities & (Clutter.InputCapabilities.POINTER | Clutter.InputCapabilities.TOUCHPAD)),
  };
}
