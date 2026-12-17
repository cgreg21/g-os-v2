import type {GtplRenderFunction} from 'gnome-extension-framework/runtime';

/**
 * No render function: `gef build` compiles each component template into its class (AOT), and the registry uses
 * that compiled render when none is given. The typings still ask for one, so every registration passes this.
 */
export const AOT_RENDER = undefined as unknown as GtplRenderFunction<any, any>;
