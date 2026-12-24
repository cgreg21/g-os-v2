/** What is asked to Tesseract, and what it answers. Plain data, so it can be tested with Node. */

import { clamp } from 'gnome-extension-framework/runtime';

/** Tesseract reads letters of about 30 pixels: those of a screen are two or three times smaller. */
const ENLARGED = 3;
const MAX_PIXELS = 12_000_000;
/** Not languages: the direction of the page, and the equations. */
const OTHERS = ['osd', 'equ'];

/** How much to enlarge a picture of the screen, without making a huge one. */
export const enlargement = (width: number, height: number): number =>
  clamp(Math.sqrt(MAX_PIXELS / (width * height)), 1, ENLARGED);

/** The installed languages, from the answer to `--list-langs`: a title, then one by line. */
export const installedLanguages = (answer: string): string[] =>
  answer.split('\n').slice(1).map((line) => line.trim()).filter((line) => /^[\w/-]+$/.test(line) && !OTHERS.includes(line));

/** The text without the page break, the spaces at the end of the lines, and more than one empty line. */
export const cleanText = (text: string): string =>
  text.replaceAll('\f', '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
