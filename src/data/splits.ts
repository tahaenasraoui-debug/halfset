/** A rotation is a list of days that repeats forever. 'r' is rest. */
export type DayType = 'F' | 'U' | 'L' | 'A' | 'P' | 'T' | 'M' | 'S' | 'X' | 'G' | 'C' | 'H' | 'c' | 'b' | 's' | 'r' | '-';
export const DAY_NAME: Record<string, string> = { F: 'Full body', U: 'Upper', L: 'Lower', A: 'Anterior', P: 'Posterior', T: 'Torso', M: 'Limbs', S: 'Push', X: 'Pull', G: 'Legs', C: 'Chest and back', H: 'Shoulders and arms', c: 'Chest', b: 'Back', s: 'Shoulders', r: 'Arms', '-': 'Rest' };

const BY_PRESET: Record<string, string> = (() => {
  const chest = 'chest', front = 'fdelt', side = 'sdelt', rear = 'rdelt', back = 'lats upback traps', bi = 'biceps brach', tri = 'triceps', fore = 'forearms', legsF = 'quads adductors', legsB = 'hams glutes calves', core = 'abs', low = 'erectors', rest = 'neck small';
  const j = (...x: string[]) => x.join(' ');
  return { F: j(chest, front, side, rear, back, bi, tri, fore, legsF, legsB, core, low, rest), U: j(chest, front, side, rear, back, bi, tri, fore), L: j(legsF, legsB, core, low), A: j(chest, front, side, bi, tri, legsF, core), P: j(rear, back, legsB, low), T: j(chest, front, side, rear, back, core), M: j(bi, tri, fore, legsF, legsB), S: j(chest, front, side, tri), X: j(rear, back, bi, fore), G: j(legsF, legsB, core, low), C: j(chest, back), H: j(front, side, rear, bi, tri, fore), c: chest, b: back, s: j(front, side, rear), r: j(bi, tri, fore) };
})();
/** The muscles a day is for, whether it was picked as a preset or by hand. */
export const musclesOf = (type: string): string[] => dayGroups(type) ?? BY_PRESET[type]?.split(' ') ?? [];
/** Back from muscles to a day type, using the short name when it is one of the presets. */
export const typeOf = (groups: string[]): string => Object.keys(BY_PRESET).find(k => { const p = BY_PRESET[k].split(' '); return p.length === groups.length && p.every(g => groups.includes(g)); }) ?? `=${groups.join(',')}`;

export interface Split { id: string; name: string; days: string[]; /** Shown first. */ common?: boolean; note: string; /** Day names for splits people build themselves. */ names?: string[] }
/** A day made from any muscles is written "=chest,triceps". */
export const dayGroups = (type: string): string[] | null => (type[0] === '=' ? type.slice(1).split(',') : null);
const s = (id: string, name: string, days: string, note: string, common = false, names?: string[]): Split => ({ id, name, days: days.split(' '), note, common, ...(names ? { names } : {}) });

export const SPLITS: Split[] = [
  s('fb3', 'Full body, 3 days', 'F - F - F - -', 'Three sessions, two rest days at the end.', true),
  s('fbeod', 'Full body, every other day', 'F - F - F - F -', 'One on, one off, forever. 3.5 sessions a week.', true),
  s('ul4', 'Upper/lower, 4 days', 'U L - U L - -', 'Everything twice a week.', true),
  s('ap4', 'Anterior/posterior, 4 days', 'A P - A P - -', 'Front of the body, then the back. Twice a week each.', true),
  s('ppl6', 'Push/pull/legs, 6 days', 'S X G S X G -', 'Short sessions, six days in the gym.', true),
  s('ap25', 'Anterior/posterior, 2.5x', 'A P A - P A - P A P - A P -', 'Five sessions a week, each half 2.5 times a week.'),
  s('ul25', 'Upper/lower, 2.5x', 'U L U - L U - L U L - U L -', 'Five sessions a week, each half 2.5 times a week.'),
  s('apinf', 'Infinity: anterior/posterior', 'A P - A P -', 'Two on, one off, never tied to the calendar. 2.3 times a week.'),
  s('ulinf', 'Infinity: upper/lower', 'U L - U L -', 'Two on, one off, never tied to the calendar. 2.3 times a week.'),
  s('tlinf', 'Infinity: torso/limbs', 'T M - T M -', 'Two on, one off, arms fresh with legs.'),
  s('pplinf', 'Infinity: push/pull/legs', 'S X G - S X G -', 'Three on, one off. 1.75 times a week.'),
  s('apeod', 'Anterior/posterior, every other day', 'A - P - A - P -', 'Never two days in a row. 1.75 times a week.'),
  s('uleod', 'Upper/lower, every other day', 'U - L - U - L -', 'Never two days in a row. 1.75 times a week.'),
  s('fb2', 'Full body, 2 days', 'F - - F - - -', 'The least time that still trains everything twice.'),
  s('fb4', 'Full body, 4 days', 'F - F - F F -', 'Few sets per session, high frequency.'),
  s('fb5', 'Full body, 5 days', 'F F - F F F -', 'Very few sets per muscle each day.'),
  s('ulf', 'Upper/lower/full, 3 days', 'U - L - F - -', 'Everything twice in three sessions.'),
  s('ul6', 'Upper/lower, 6 days', 'U L U L U L -', 'Three times a week each.'),
  s('tl4', 'Torso/limbs, 4 days', 'T M - T M - -', 'Arms get trained fresh, away from pressing.'),
  s('fbul', 'Full body plus upper/lower', 'F - U L - F -', 'Two full days around an upper/lower pair.'),
  s('pplul', 'Push/pull/legs plus upper/lower', 'S X G - U L -', 'Five days, everything twice.'),
  s('pp4', 'Push/pull plus legs, 4 days', 'S X - G U - -', 'Upper body twice, legs in one long day.'),
  s('arnold', 'Chest and back / shoulders and arms / legs', 'C H G C H G -', 'Six days, everything twice.'),
  s('apu', 'Anterior/posterior/upper', 'A P - U A P -', 'An upper day between two rounds, so upper body gets a third day.'),
  s('ulul', 'Lower three times, upper twice', 'L U - L - U L', 'Same weekly sets. Legs are spread over three days.'),
  s('ap6', 'Anterior/posterior, 6 days', 'A P A P A P -', 'Three times a week each, short sessions.'),
  s('ap35', 'Anterior/posterior, three on, one off', 'A P A - P A P -', 'Each half every two to three days.'),
  s('ap3', 'Anterior/posterior, 3 days', 'A - P - A - - P - A - P - -', 'Three sessions a week that swap every week.'),
  s('ul3', 'Upper/lower, 3 days', 'U - L - U - - L - U - L - -', 'Three sessions a week that swap every week.'),
  s('ul35', 'Upper/lower, three on, one off', 'U L U - L U L -', 'Each half every two to three days.'),
  s('apul', 'Anterior/posterior plus upper/lower', 'A P - U L - -', 'Four days, two ways of pairing muscles.'),
  s('fbap', 'Full body plus anterior/posterior', 'F - A P - F -', 'Two full days around an anterior/posterior pair.'),
  s('fb21', 'Full body, two on, one off', 'F F - F F -', 'Very high frequency, few sets each day.'),
  s('fbwe', 'Weekend only', 'F F - - - - -', 'Two back-to-back days. Long sessions.'),
  s('tleod', 'Torso/limbs, every other day', 'T - M - T - M -', 'Never two days in a row. 1.75 times a week.'),
  s('tl25', 'Torso/limbs, 2.5x', 'T M T - M T - M T M - T M -', 'Five sessions a week, each half 2.5 times a week.'),
  s('ppleod', 'Push/pull/legs, every other day', 'S - X - G - S - X - G -', 'Low time cost. Each muscle a little over once a week.'),
  s('ppl3', 'Push/pull/legs, 3 days', 'S - X - G - -', 'Everything once a week.'),
  s('ppl5', 'Push/pull/legs, 5 days', 'S X G - S X - G S X - G S X G - S X - G -', 'Five days a week, rolling on through a three-week block.'),
  s('ppf', 'Push/pull/legs plus full body', 'S X G - F - -', 'Three short days and one full day.'),
  s('ula', 'Upper/lower plus arms', 'U L - U L r -', 'A fifth short day for arms.'),
  s('fba', 'Full body plus arms', 'F - F r F - -', 'A short arm day between full days.'),
  s('cgh', 'Chest and back / legs / shoulders and arms, 3 on, 1 off', 'C G H - C G H -', 'Opposing muscles together. 1.75 times a week.'),
  s('cgh5', 'Chest and back / legs / shoulders and arms, 5 days', 'C G H - C G -', 'Shoulders and arms get their own day once a week.'),
  s('ulu', 'Upper three times, lower twice', 'U L U - U L -', 'Same weekly sets. Upper body is spread over three days.'),
  s('pow', 'Upper/lower plus body parts, 5 days', 'U L - =upback,lats,sdelt,rdelt,traps G =chest,biceps,brach,triceps,forearms -', 'Two broad days early, three focused days after.', false, ['Upper', 'Lower', '', 'Back and shoulders', 'Legs', 'Chest and arms', '']),
  s('cbls', 'Chest and triceps / back and biceps / legs / shoulders', '=chest,triceps =lats,upback,traps,biceps,brach - G =fdelt,sdelt,rdelt - -', 'The classic four-day gym split.', false, ['Chest and triceps', 'Back and biceps', '', 'Legs', 'Shoulders', '', '']),
  s('bro', 'One muscle a day, 5 days', 'c b s G r - -', 'High volume per session, once a week.'),
];
export const SPLIT_BY_ID: Record<string, Split> = Object.assign(Object.create(null), Object.fromEntries(SPLITS.map(x => [x.id, x])));

/** Starting volume in weekly sets. One lift for each basic job a muscle does. */
export const STARTERS: { id: string; name: string; note: string; lifts: [string, number][] }[] = [
  { id: 'gym', name: 'Full gym', note: 'Machines, cables and free weights', lifts: [['hack-squat', 3], ['incline-smith-press', 4], ['chest-supported-row', 4], ['stiff-leg-deadlift', 3], ['pec-deck', 4], ['lat-pulldown', 4], ['machine-shoulder-press', 2], ['single-arm-pulldown', 3], ['leg-extension', 4], ['seated-leg-curl', 4], ['kelso-shrug', 2], ['cable-lateral-raise', 5], ['reverse-pec-deck', 2], ['machine-preacher-curl', 4], ['hammer-curl', 2], ['overhead-cable-extension', 4], ['jm-press', 2], ['hip-adduction-machine', 3], ['standing-calf-raise', 4], ['cable-crunch', 3]] },
  { id: 'free', name: 'Barbell and dumbbells', note: 'Rack, bench, bar and dumbbells', lifts: [['back-squat', 4], ['incline-dumbbell-press', 4], ['incline-dumbbell-row', 4], ['romanian-deadlift', 4], ['dumbbell-bench-press', 4], ['pull-up', 5], ['overhead-press', 2], ['dumbbell-row', 3], ['bulgarian-split-squat', 2], ['dumbbell-kelso-shrug', 2], ['dumbbell-lateral-raise', 5], ['dumbbell-rear-delt-fly', 2], ['incline-dumbbell-curl', 4], ['hammer-curl', 2], ['skullcrusher', 4], ['single-leg-calf-raise', 4], ['decline-crunch', 3]] },
  { id: 'cali', name: 'Calisthenics', note: 'Bar, dip bars and the floor', lifts: [['pull-up', 5], ['chest-dip', 5], ['pistol-squat', 4], ['tuck-front-lever', 3], ['pseudo-planche-push-up', 3], ['nordic-curl', 4], ['chin-up', 3], ['wall-handstand-push-up', 3], ['inverted-row', 3], ['reverse-nordic', 3], ['bodyweight-triceps-extension', 3], ['ring-curl', 3], ['scapular-row', 2], ['single-leg-hip-thrust', 3], ['single-leg-calf-raise', 4], ['hanging-leg-raise', 3], ['l-sit', 2]] },
  { id: 'min', name: 'Minimal', note: 'Ten lifts that cover everything', lifts: [['leg-press', 4], ['machine-chest-press', 4], ['chest-supported-row', 4], ['romanian-deadlift', 3], ['lat-pulldown', 4], ['dumbbell-lateral-raise', 4], ['seated-leg-curl', 3], ['cable-curl', 3], ['overhead-cable-extension', 3], ['standing-calf-raise', 3]] },
  { id: 'home', name: 'Home', note: 'Dumbbells, a bench or chair, and the floor', lifts: [['bulgarian-split-squat', 4], ['dumbbell-bench-press', 4], ['dumbbell-row', 4], ['dumbbell-romanian-deadlift', 4], ['decline-push-up', 3], ['dumbbell-pullover', 4], ['goblet-squat', 3], ['sliding-leg-curl', 3], ['seated-dumbbell-press', 2], ['dumbbell-lateral-raise', 5], ['dumbbell-rear-delt-fly', 2], ['dumbbell-kelso-shrug', 2], ['dumbbell-curl', 4], ['hammer-curl', 2], ['dumbbell-overhead-extension', 4], ['single-leg-calf-raise', 4], ['reverse-crunch', 3]] },
];
