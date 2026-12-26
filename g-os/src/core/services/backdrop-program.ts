import Cogl from 'gi://Cogl';
import {liquidCode, liquidDeclarations, maskCode, maskDeclarations} from './backdrop-shaders.js';

/** Shared by every backdrop: Cogl compiles one program for each snippet object, even with the same source. */
const snippets = new Map<boolean, Cogl.Snippet>();

/** The program that cuts and colours a blur, with the rim of a thick glass or not. */
export function maskSnippet(liquid: boolean): Cogl.Snippet {
    const snippet = snippets.get(liquid) ?? Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT,
        liquid ? liquidDeclarations : maskDeclarations, liquid ? liquidCode : maskCode);
    snippets.set(liquid, snippet);
    return snippet;
}

/** The saturation and grain that GNOME gives to the blur behind windows, so that every blur looks the same. */
export function nativeBlurLook(): {saturation: number; noise: number} {
    const compositor = global.compositor as unknown as {get_background_blur_params?(): [number, number, number]};
    const [, saturation, noise] = compositor.get_background_blur_params?.() ?? [0, 1.25, 0.015];
    return {saturation, noise};
}
