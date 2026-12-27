import { readBody, type BodyData } from './bodyFile';
import { loadModel } from './Surface';
let kept: Promise<BodyData> | null = null;
/** The body, read once. Opening his page again must not read it again. */
export const loadParts = (): Promise<BodyData> => (kept ??= loadModel().then(readBody).catch(e => { kept = null; throw e; }));
