import type { View as Side } from '../data/muscleArt';
import { COVER } from '../data/muscleCover';
import type { Muscle } from '../data/muscles';
import type { Credits } from '../data/patterns';

const CLOSE: Side[] = ['fu', 'bu', 'fl', 'bl'];
const most = (m: Muscle) => Math.max(...CLOSE.map(v => COVER[v][m] ?? 0), 0.0001);
/** The close-up that shows the most of what a lift trains. */
export const sideOf = (c: Credits): Side => { let best: Side = 'fu', top = -1; for (const v of CLOSE) { const s = (Object.entries(c) as [Muscle, number][]).reduce((a, [m, k]) => a + (k * k * (COVER[v][m] ?? 0)) / most(m), 0); if (s > top + 1e-6) { top = s; best = v; } } return best; };
