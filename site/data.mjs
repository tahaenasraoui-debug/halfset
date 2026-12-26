// Asks the app's own planner for the numbers on the website, so the site can never claim something the app does not do.
import { createServer } from 'vite';
export async function appData() {
  const v = await createServer({ configFile: false, root: new URL('..', import.meta.url).pathname, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const load = p => v.ssrLoadModule(p);
  try {
    const { SPLITS } = await load('/src/data/splits.ts'), { EXERCISES } = await load('/src/data/exercises.ts'), { GROUPS, MUSCLES } = await load('/src/data/muscles.ts');
    const { buildPlan, starterPlan, weeklySets } = await load('/src/lib/plan.ts'), { volumeOf } = await load('/src/lib/volume.ts');
    const p = starterPlan('gym', 'fb3'), sets = plan => { const g = volumeOf(weeklySets(plan)).groups; return GROUPS.map(x => Math.round(g[x.id] * 100) / 100); };
    const from = sets(p), splits = SPLITS.map(s => ({ id: s.id, name: s.name, note: s.note, week: Math.round(s.days.filter(x => x !== '-').length * 700 / s.days.length) / 100, sets: s.id === 'fb3' ? from : sets(buildPlan(p.targets, s, p.reps, undefined, p)) }));
    for (const s of splits) s.sets.forEach((n, i) => { if (Math.abs(n - from[i]) > 1.001) throw new Error(`${s.name} moves ${GROUPS[i].name} by ${n - from[i]}`); });
    return { groups: GROUPS.map(g => g.name), splits, lifts: EXERCISES.map(e => ({ n: e.name, a: e.aka, q: e.equip, c: e.cue, m: GROUPS.map((g, i) => [i, Math.max(0, ...g.muscles.map(m => e.credits[m] ?? 0))]).filter(x => x[1]).sort((a, b) => b[1] - a[1]) })) };
  } finally { await v.close(); }
}
