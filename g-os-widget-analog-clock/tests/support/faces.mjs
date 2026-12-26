import { readdirSync, readFileSync } from 'node:fs';
import { compileFace } from '../../dist/watchface/models/face.js';

const folder = new URL('../../assets/faces/', import.meta.url);
/** The faces of the package, by their folder. */
export const FACES = Object.fromEntries(readdirSync(folder).map((id) => [id, compileFace(JSON.parse(readFileSync(new URL(`${id}/face.json`, folder), 'utf8')))]));
