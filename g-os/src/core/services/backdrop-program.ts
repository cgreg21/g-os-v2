import Cogl from 'gi://Cogl';
import {lettersCode, lettersDeclarations, liquidCode, liquidDeclarations, maskCode, maskDeclarations, windowCode, windowDeclarations} from './backdrop-shaders.js';

/** Shared by every backdrop: Cogl compiles one program for each snippet object, even with the same source. */
const snippets = new Map<Cut, Cogl.Snippet>();

/** A flat glass, one with a thick rim, letters cut in a thick glass, and one laid over a window. */
export type Cut = 'flat' | 'liquid' | 'letters' | 'window';
const SOURCES: Readonly<Record<Cut, readonly [declarations: string, code: string]>> = {
    flat: [maskDeclarations, maskCode], liquid: [liquidDeclarations, liquidCode], letters: [lettersDeclarations, lettersCode],
    window: [windowDeclarations, windowCode],
};

/** The program that cuts and colours a blur. */
export function maskSnippet(cut: Cut): Cogl.Snippet {
    const snippet = snippets.get(cut) ?? Cogl.Snippet.new(Cogl.SnippetHook.FRAGMENT, ...SOURCES[cut]);
    snippets.set(cut, snippet);
    return snippet;
}

/** The saturation and grain that GNOME gives to the blur behind windows, so that every blur looks the same. */
export function nativeBlurLook(): {saturation: number; noise: number} {
    const compositor = global.compositor as unknown as {get_background_blur_params?(): [number, number, number]};
    const [, saturation, noise] = compositor.get_background_blur_params?.() ?? [0, 1.25, 0.015];
    return {saturation, noise};
}
