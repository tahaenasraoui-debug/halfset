/** Our own street map, drawn for someone on foot: paths, dirt trails, running tracks, drinking water and toilets stand out, and roads for cars stay quiet.
 *  About half the layers of a ready-made map, so a cheap phone has less to draw. The data has the OpenMapTiles layout and comes from OpenFreeMap. */
export const HOST = 'https://tiles.openfreemap.org';
export const CREDIT = '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const light = { land: '#EFF2F0', built: '#E8ECE9', grass: '#D6E5CF', wood: '#C3D9BC', sand: '#EFE6CE', water: '#AFCFDD', pitch: '#C7DFBF', oval: '#E3B9A3', tall: '#D9DFDC', edge: '#C9D1CE', road: '#FFFFFF', main: '#FFF6DC', fast: '#EADFC6', casing: '#CBD3D0', rail: '#B9C2C0', path: '#2F7F6A', trail: '#96683A', line: '#A9B3B1', name: '#4F5C60', place: '#14191B', wet: '#2C6E86', green: '#3E6A47', halo: '#FBFCFB', tap: '#1F7FAE', wc: '#6B5B95' };
const dark: typeof light = { land: '#13181A', built: '#171D1F', grass: '#17251D', wood: '#1A2E22', sand: '#2A2719', water: '#0F2F3D', pitch: '#1E3325', oval: '#5A3527', tall: '#262F32', edge: '#313B3E', road: '#3A4549', main: '#4D5551', fast: '#4A483C', casing: '#0C1011', rail: '#3A4447', path: '#5FB79D', trail: '#C39A63', line: '#46524F', name: '#A9B5B9', place: '#EDF1F0', wet: '#7FB9CF', green: '#8DBB95', halo: '#0F1314', tap: '#5DB7E3', wc: '#A999D6' };
export const inks = (isDark: boolean) => (isDark ? dark : light);

/** From the slowest stretch of a run to the fastest. */
export const paceInks = (isDark: boolean) => (isDark ? ['#71909B', '#9C8A87', '#C98579', '#EC7463', '#FF5440'] : ['#6F8F9B', '#A58781', '#C27468', '#BD4A3C', '#97190E']);

// The map has its own little language, so its rules are plain lists.
type X = any;
const is = (k: string, ...v: string[]): X => ['match', ['get', k], v, true, false], not = (x: X): X => ['!', x], all = (...x: X[]): X => ['all', ...x];
const grow = (...stops: X[]): X => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
/** The width of a road by how important it is, plus `more` on top for its edge. */
const wide = (more: number): X => { const at = (fast: number, one: number, two: number, three: number, small: number, tiny: number, m: number): X => ['match', ['get', 'class'], ['motorway', 'trunk'], fast + m, 'primary', one + m, 'secondary', two + m, 'tertiary', three + m, 'minor', small + m, tiny + m]; return grow(9, at(1, 0.8, 0.4, 0, 0, 0, 0), 12, at(3, 2.6, 2, 1.4, 0.7, 0.3, more * 0.5), 15, at(7, 6.5, 5.5, 5, 3.6, 1.8, more), 18, at(24, 22, 20, 18, 14, 7, more * 1.5)); };
/** Signs are written in the local language. Where that is not Latin, the Latin form comes along. */
const named = (gap: string): X => ['case', ['has', 'name:nonlatin'], ['concat', ['get', 'name:latin'], gap, ['get', 'name:nonlatin']], ['get', 'name']];
const LINES: X = ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false], POINTS: X = ['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false];

export interface From { /** The list of tiles on the server, or the files on the phone. */ tiles: { url: string } | { tiles: string[]; minzoom: number; maxzoom: number }; glyphs: string; /** What the two letter sets are called there. */ fonts: { plain: string; bold: string } }
export const ONLINE: From = { tiles: { url: `${HOST}/planet` }, glyphs: `${HOST}/fonts/{fontstack}/{range}.pbf`, fonts: { plain: 'Noto Sans Regular', bold: 'Noto Sans Bold' } };
/** Routes go right under the first of the names, and tall buildings lower still, so a building never hides the route. */
export const BELOW = 'name-street', BELOW_TALL = 'border';
export function mapStyle(isDark: boolean, from: From = ONLINE): X {
  const c = inks(isDark), S = 'openmaptiles', { plain, bold } = from.fonts;
  const area = (id: string, layer: string, filter: X, color: string, more: X = {}): X => ({ id, type: 'fill', source: S, 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-color': color, 'fill-antialias': false }, ...more });
  const line = (id: string, layer: string, filter: X, paint: X, more: X = {}): X => ({ id, type: 'line', source: S, 'source-layer': layer, ...(filter ? { filter } : {}), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint, ...more });
  const text = (id: string, layer: string, filter: X, layout: X, color: string, more: X = {}): X => ({ id, type: 'symbol', source: S, 'source-layer': layer, ...(filter ? { filter } : {}), layout: { 'text-font': [plain], 'text-size': 12, 'text-max-width': 8, ...layout }, paint: { 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.4 }, ...more });
  const roads = is('class', 'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'), foot = all(is('class', 'path', 'track'), not(is('subclass', 'platform', 'corridor')), not(is('access', 'no', 'private'))), dirt: X = ['any', ['==', ['get', 'class'], 'track'], ['==', ['get', 'surface'], 'unpaved'], is('subclass', 'path', 'bridleway')], under: X = ['match', ['get', 'brunnel'], 'tunnel', 0.25, 1];
  return {
    version: 8, name: 'Halfset', glyphs: from.glyphs, light: { anchor: 'viewport', color: '#FFFFFF', intensity: isDark ? 0.35 : 0.22, position: [1.2, 210, 35] }, sources: { [S]: { type: 'vector', ...from.tiles, attribution: CREDIT } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      area('built', 'landuse', is('class', 'residential', 'suburb', 'quarter', 'commercial', 'industrial', 'retail'), c.built, { maxzoom: 14 }),
      area('grass', 'landcover', is('class', 'grass', 'farmland', 'wetland'), c.grass),
      area('wood', 'landcover', is('class', 'wood'), c.wood),
      area('sand', 'landcover', is('class', 'sand', 'rock'), c.sand),
      area('pitch', 'landuse', is('class', 'pitch', 'stadium', 'playground', 'cemetery'), c.pitch, { minzoom: 12 }),
      area('oval', 'landuse', is('class', 'track'), c.oval, { minzoom: 12 }),
      line('stream', 'waterway', not(is('brunnel', 'tunnel')), { 'line-color': c.water, 'line-width': grow(10, ['match', ['get', 'class'], ['river', 'canal'], 1, 0.4], 18, ['match', ['get', 'class'], ['river', 'canal'], 12, 4]) }),
      area('water', 'water', not(is('brunnel', 'tunnel')), c.water),
      line('runway', 'aeroway', LINES, { 'line-color': c.casing, 'line-width': grow(11, 1, 18, 26) }, { minzoom: 11 }),
      area('houses', 'building', null, c.tall, { minzoom: 14, paint: { 'fill-color': c.tall, 'fill-outline-color': c.edge, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0.4, 15, 1] } }),
      line('rails', 'transportation', all(is('class', 'rail', 'transit'), not(is('brunnel', 'tunnel'))), { 'line-color': c.rail, 'line-width': grow(10, 0.6, 18, 3) }, { minzoom: 10 }),
      // Under the roads on purpose: a pavement then hides below its street, and only paths of their own are left.
      line('path', 'transportation', all(foot, LINES, not(dirt)), { 'line-color': c.path, 'line-width': grow(13, 0.5, 15, 1.1, 18, 3.6), 'line-opacity': ['match', ['get', 'brunnel'], 'tunnel', 0.2, 0.8] }, { minzoom: 13 }),
      line('road-edge', 'transportation', all(roads, LINES), { 'line-color': c.casing, 'line-width': wide(1.6), 'line-opacity': under }, { minzoom: 12 }),
      line('road', 'transportation', all(roads, LINES), { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk'], c.fast, ['primary', 'secondary'], c.main, c.road], 'line-width': wide(0), 'line-opacity': under }, { minzoom: 8, layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['match', ['get', 'class'], ['motorway', 'trunk'], 5, 'primary', 4, 'secondary', 3, 'tertiary', 2, 'minor', 1, 0] } }),
      line('trail', 'transportation', all(foot, LINES, dirt), { 'line-color': c.trail, 'line-width': grow(12, 0.6, 15, 1.4, 18, 4), 'line-dasharray': [2.2, 1.4] }, { minzoom: 12, layout: { 'line-cap': 'butt', 'line-join': 'round' } }),
      line(BELOW_TALL, 'boundary', all(['<=', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]), { 'line-color': c.line, 'line-width': 1, 'line-dasharray': [4, 3] }, { maxzoom: 13 }),
      text(BELOW, 'transportation_name', LINES, { 'symbol-placement': 'line', 'symbol-spacing': 340, 'text-rotation-alignment': 'map', 'text-size': grow(14, 10.5, 18, 15), 'text-field': named(' '), 'text-max-angle': 32 }, c.name, { minzoom: 14 }),
      text('name-river', 'waterway', LINES, { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-letter-spacing': 0.08, 'text-field': named(' ') }, c.wet, { minzoom: 12 }),
      text('name-water', 'water_name', POINTS, { 'text-field': named('\n') }, c.wet, { minzoom: 12 }),
      text('name-park', 'poi', all(is('class', 'park', 'stadium', 'cemetery', 'golf'), ['has', 'name']), { 'text-field': named('\n'), 'text-font': [bold], 'text-size': 12 }, c.green, { minzoom: 14 }),
      text('name-peak', 'mountain_peak', ['has', 'ele'], { 'text-field': ['concat', ['coalesce', ['get', 'name'], ''], ' ', ['to-string', ['get', 'ele']], ' m'], 'text-font': [bold], 'text-size': 12 }, c.trail, { minzoom: 11 }),
      { id: 'help', type: 'circle', source: S, 'source-layer': 'poi', minzoom: 14.5, filter: is('class', 'drinking_water', 'toilets'), paint: { 'circle-radius': grow(14, 2.5, 18, 6), 'circle-color': ['match', ['get', 'class'], 'toilets', c.wc, c.tap], 'circle-stroke-width': 1.5, 'circle-stroke-color': c.halo } },
      text('help-name', 'poi', is('class', 'drinking_water', 'toilets'), { 'text-field': ['match', ['get', 'class'], 'toilets', 'WC', 'Water'], 'text-font': [bold], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.6] }, c.tap, { minzoom: 16, paint: { 'text-color': ['match', ['get', 'class'], 'toilets', c.wc, c.tap], 'text-halo-color': c.halo, 'text-halo-width': 1.4 } }),
      text('name-quarter', 'place', is('class', 'suburb', 'quarter', 'neighbourhood', 'hamlet', 'isolated_dwelling'), { 'text-field': named('\n'), 'text-size': 12, 'text-letter-spacing': 0.06, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, c.name, { minzoom: 11, maxzoom: 16.5 }),
      text('name-town', 'place', is('class', 'city', 'town', 'village'), { 'text-field': named('\n'), 'text-font': [bold], 'text-size': ['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'class'], 'city', 13, 10], 14, ['match', ['get', 'class'], 'city', 22, 'town', 17, 14]], 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, c.place, { maxzoom: 15.5 }),
    ],
  };
}
/** Buildings with their real height, where OpenStreetMap knows it. Solid, because see-through ones take a cheap phone twice the work. */
export const buildings = (isDark: boolean): X => { const c = inks(isDark); return { id: 'tall', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, filter: ['!=', ['get', 'hide_3d'], true], paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, c.tall, 60, isDark ? '#3A474B' : '#EEF2F0'], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_height'], 5]], 'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_min_height'], 0]], 'fill-extrusion-opacity': 1 } }; };
/** The bold letters are called this in the map someone sees, for numbers drawn on a route. */
export const boldIn = (look: string): string => (look.includes(ONLINE.glyphs) ? ONLINE.fonts.bold : 'bold');
/** The look as text, made once. Handing the map an object instead makes it write all of this out again on every redraw. */
const made = new Map<string, string>();
export function styleText(isDark: boolean, from: From = ONLINE): string { const k = `${isDark}|${JSON.stringify(from)}`; let s = made.get(k); if (!s) { if (made.size > 6) made.clear(); made.set(k, (s = JSON.stringify(mapStyle(isDark, from)))); } return s; }
