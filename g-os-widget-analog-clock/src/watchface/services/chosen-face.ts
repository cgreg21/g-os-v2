import type { GosWidgetContext } from 'gnome-extension-framework/runtime';
import type { LoadedFace } from '../../app/analog-face.ts';
import { FaceError } from '../models/face.ts';
import { folderAt, readFace } from './face-files.ts';

/** A face the user added: g-os finds them, in `~/.local/share/g-os-2/faces/`. */
export interface AddedFace {
  /** What the option « Cadran » is worth. */
  readonly value: string;
  /** The address of its folder. */
  readonly folder: string;
  /** The path of the picture that is drawn when the folder has none. */
  readonly picture: string;
}

type Api = GosWidgetContext['api'];
/** The first versions of g-os do not have it. */
interface AddedApi {
  addedChoices?(key: string): readonly AddedFace[];
  watchAddedChoices?(key: string, callback: (faces: readonly AddedFace[]) => void): void;
}

const addedFaces = (api: Api): readonly AddedFace[] => (api as AddedApi).addedChoices?.('face') ?? [];
/** The faces the user added, at once and at each change. */
export const watchAddedFaces = (api: Api, callback: (faces: readonly AddedFace[]) => void): void => (api as AddedApi).watchAddedChoices?.('face', callback);

/** The face of the option. Throws with what is wrong with it, for its author to read on the widget. */
export function loadFace(api: Api, value: string): LoadedFace {
  const added = addedFaces(api).find((face) => face.value === value);
  try {
    return readFace(folderAt(added?.folder ?? api.asset(`assets/faces/${value}`)));
  } catch (error) {
    const problems = error instanceof FaceError ? error.problems : [error instanceof Error ? error.message : String(error)];
    const more = problems.length > 1 ? `\n… et ${problems.length - 1} autre${problems.length > 2 ? 's' : ''}` : '';
    throw new Error(`Cadran « ${value.replace(/^.*:/, '')} »\n${problems[0]}${more}`);
  }
}
