import { parseGlb, type Part } from './bodyScene';
import { loadModel } from './Surface';
let kept: Promise<Part[]> | null = null;
/** The body, read once. Opening his page again must not read 65,000 points again. */
export const loadParts = (): Promise<Part[]> => (kept ??= loadModel().then(parseGlb).catch(e => { kept = null; throw e; }));
