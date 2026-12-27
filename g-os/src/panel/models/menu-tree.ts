/** An entry of a menu read from an application, with the property names of DBusMenu. */
export interface MenuNode {
  id: number;
  properties: Record<string, any>;
  children: MenuNode[];
  model?: any;
}

export const separator = (id: number): MenuNode => ({ id, properties: { type: 'separator' }, children: [] });

/** Writes a plain text as a DBusMenu label, where `&` and `_` mark the letter of the keyboard. */
export const plainLabel = (text: string): string => text.replace(/&/g, '&&').replace(/_/g, '__');

/** What is compared to know whether a menu changed. */
export const treeSignature = (node: MenuNode): string =>
  JSON.stringify(node, (key, value) => (key === 'model' ? undefined : value));
