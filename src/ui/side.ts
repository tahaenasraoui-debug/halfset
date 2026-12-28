import type { View as Side } from '../data/muscleArt';
import { COVER } from '../data/muscleCover';
import type { Muscle } from '../data/muscles';
import type { Credits } from '../data/patterns';

const CLOSE: Side[] = ['fu', 'bu', 'fl', 'bl'];
const most = (m: Muscle) => Math.max(...CLOSE.map(v => COVER[v][m] ?? 0), 0.0001);
/** The close-up that shows the most of what a lift trains. Big muscles count for more, so a chin-up shows the back and not the arms. The first main muscle counts twice, so a squat shows the quads. */
export const sideOf = (c: Credits): Side => {
  const all = Object.entries(c) as [Muscle, number][], main = all.reduce((a, b) => (b[1] > a[1] ? b : a), all[0]); let best: Side = 'fu', top = -1;
  for (const v of CLOSE) { const s = all.reduce((a, x) => a + ((x === main ? 2 : 1) * x[1] ** 2 * (COVER[v][x[0]] ?? 0)) / Math.sqrt(most(x[0])), 0); if (s > top + 1e-6) { top = s; best = v; } }
  return best;
};
