import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { describe, expect, it } from 'vitest';
import { BELOW, BELOW_TALL, boldIn, buildings, CREDIT, mapStyle, ONLINE, paceInks, styleText } from '../src/lib/mapStyle';
import { PACES } from '../src/lib/path';
/* eslint-disable @typescript-eslint/no-explicit-any -- the map's own format */
describe('the look of the map', () => {
  it('follows the rules of the map library, in light and dark', () => { for (const dark of [false, true]) { const s = mapStyle(dark, ONLINE) as any, i = s.layers.findIndex((l: any) => l.id === BELOW_TALL); s.layers.splice(i, 0, buildings(dark)); expect(validateStyleMin(s).map(e => e.message)).toEqual([]); } });
  it('has the places the app draws at, buildings under routes under names', () => { const ids = (mapStyle(false, ONLINE) as any).layers.map((l: any) => l.id); expect(ids.indexOf(BELOW_TALL)).toBeGreaterThan(0); expect(ids.indexOf(BELOW)).toBeGreaterThan(ids.indexOf(BELOW_TALL)); expect(new Set(ids).size).toBe(ids.length); });
  it('credits OpenStreetMap and stays small', () => { for (const dark of [false, true]) { expect(styleText(dark)).toContain(JSON.stringify(CREDIT).slice(1, -1)); expect(styleText(dark).length).toBeLessThan(20000); expect(styleText(dark)).toBe(styleText(dark)); expect(paceInks(dark)).toHaveLength(PACES); } expect(CREDIT).toMatch(/OpenStreetMap/); });
  it('knows which bold letters are there', () => { expect(boldIn(styleText(false))).toBe('Noto Sans Bold'); expect(boldIn(styleText(false, { ...ONLINE, glyphs: 'file:///x/{fontstack}-{range}.pbf', fonts: { plain: 'regular', bold: 'bold' } }))).toBe('bold'); });
});
