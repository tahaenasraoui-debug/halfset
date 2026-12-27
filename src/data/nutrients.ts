/** Order is fixed: it is how amounts are stored. Add new ones at the end only.
 *  `dv` is the US FDA Daily Value for adults, from 21 CFR 101.9. `max` marks the ones to stay under. */
export interface Nutrient { id: string; name: string; unit: 'kcal' | 'g' | 'mg' | 'µg'; dv?: number; max?: true; group: 'main' | 'carb' | 'fat' | 'mineral' | 'vitamin' | 'other' }
const x = (id: string, name: string, unit: Nutrient['unit'], group: Nutrient['group'], dv?: number, max?: true): Nutrient => ({ id, name, unit, group, ...(dv ? { dv } : {}), ...(max ? { max } : {}) });
export const NUTRIENTS: Nutrient[] = [
  x('kcal', 'Calories', 'kcal', 'main'), x('protein', 'Protein', 'g', 'main'), x('carbs', 'Carbs', 'g', 'main'), x('fat', 'Fat', 'g', 'main'),
  x('fiber', 'Fiber', 'g', 'carb', 28), x('sugar', 'Sugar', 'g', 'carb'), x('sat', 'Saturated fat', 'g', 'fat', 20, true), x('mono', 'Monounsaturated fat', 'g', 'fat'), x('poly', 'Polyunsaturated fat', 'g', 'fat'), x('trans', 'Trans fat', 'g', 'fat'), x('omega3', 'Omega-3', 'g', 'fat'), x('chol', 'Cholesterol', 'mg', 'fat', 300, true),
  x('sodium', 'Sodium', 'mg', 'mineral', 2300, true), x('potassium', 'Potassium', 'mg', 'mineral', 4700), x('calcium', 'Calcium', 'mg', 'mineral', 1300), x('iron', 'Iron', 'mg', 'mineral', 18), x('magnesium', 'Magnesium', 'mg', 'mineral', 420), x('phosphorus', 'Phosphorus', 'mg', 'mineral', 1250), x('zinc', 'Zinc', 'mg', 'mineral', 11), x('copper', 'Copper', 'mg', 'mineral', 0.9), x('manganese', 'Manganese', 'mg', 'mineral', 2.3), x('selenium', 'Selenium', 'µg', 'mineral', 55),
  x('a', 'Vitamin A', 'µg', 'vitamin', 900), x('c', 'Vitamin C', 'mg', 'vitamin', 90), x('d', 'Vitamin D', 'µg', 'vitamin', 20), x('e', 'Vitamin E', 'mg', 'vitamin', 15), x('k', 'Vitamin K', 'µg', 'vitamin', 120), x('b1', 'Vitamin B1', 'mg', 'vitamin', 1.2), x('b2', 'Vitamin B2', 'mg', 'vitamin', 1.3), x('b3', 'Vitamin B3', 'mg', 'vitamin', 16), x('b5', 'Vitamin B5', 'mg', 'vitamin', 5), x('b6', 'Vitamin B6', 'mg', 'vitamin', 1.7), x('b9', 'Folate', 'µg', 'vitamin', 400), x('b12', 'Vitamin B12', 'µg', 'vitamin', 2.4), x('choline', 'Choline', 'mg', 'vitamin', 550),
  x('caffeine', 'Caffeine', 'mg', 'other'), x('alcohol', 'Alcohol', 'g', 'other'), x('water', 'Water in food', 'g', 'other'),
];
export const N_AT: Record<string, number> = Object.fromEntries(NUTRIENTS.map((n, i) => [n.id, i]));
