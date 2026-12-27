// Asks the app's own planner for the numbers on the website, so the site can never claim something the app does not do.
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
/** The lifts the animals do in the film, with the muscles the film lights up. */
const WALK = { cat: ['Dumbbell curl', 'biceps', 'brachialis'], seal: ['Seal row', 'upback', 'rdelt', 'lats', 'biceps', 'brachialis'], black: ['Pull-up', 'lats', 'upback', 'biceps', 'brachialis'], brown: ['Back squat', 'erectors', 'glutes', 'quads', 'adductors'], polar: ['Conventional deadlift', 'uptrap', 'erectors', 'forearm', 'glutes', 'hams', 'quads'] };
const SAME = { glutes: 'glute_max', forearm: 'fflex' }, SAY = { glutes: 'Glutes', forearm: 'Forearms', erectors: 'Lower back' };
export async function appData() {
  const v = await createServer({ configFile: false, root: new URL('..', import.meta.url).pathname, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const load = p => v.ssrLoadModule(p);
  try {
    const { SPLITS } = await load('/src/data/splits.ts'), { EXERCISES } = await load('/src/data/exercises.ts'), { GROUPS, MUSCLES } = await load('/src/data/muscles.ts');
    const { buildPlan, starterPlan, weeklySets } = await load('/src/lib/plan.ts'), { volumeOf } = await load('/src/lib/volume.ts');
    const p = starterPlan('gym', 'fb3'), sets = plan => { const g = volumeOf(weeklySets(plan)).groups; return GROUPS.map(x => Math.round(g[x.id] * 100) / 100); };
    const from = sets(p), splits = SPLITS.map(s => ({ id: s.id, name: s.name, note: s.note, week: Math.round(s.days.filter(x => x !== '-').length * 700 / s.days.length) / 100, sets: s.id === 'fb3' ? from : sets(buildPlan(p.targets, s, p.reps, undefined, p)) }));
    for (const s of splits) s.sets.forEach((n, i) => { if (Math.abs(n - from[i]) > 1.001) throw new Error(`${s.name} moves ${GROUPS[i].name} by ${n - from[i]}`); });
    const film = readFileSync(new URL('../tools/gym/lifts.ts', import.meta.url), 'utf8');
    const walk = Object.entries(WALK).map(([who, [name, ...ms]]) => { const e = EXERCISES.find(x => x.name === name), lit = film.match(new RegExp(`${who}: \\{([^}]*)\\}`))[1]; return { who, name, all: EXERCISES.indexOf(e), tags: ms.map(m => { const k = e.credits[SAME[m] ?? m]; if (k !== +lit.match(new RegExp(`${m}: ([\\d.]+)`))[1]) throw new Error(`${name} counts ${k} for ${m}, the film shows something else`); return { m, name: SAY[m] ?? MUSCLES[m].name, k }; }) }; });
    return { walk, groups: GROUPS.map(g => g.name), splits, lifts: EXERCISES.map(e => ({ n: e.name, a: e.aka, q: e.equip, c: e.cue, m: GROUPS.map((g, i) => [i, Math.max(0, ...g.muscles.map(m => e.credits[m] ?? 0))]).filter(x => x[1]).sort((a, b) => b[1] - a[1]) })) };
  } finally { await v.close(); }
}
