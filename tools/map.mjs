// node tools/map.mjs
// Copies the browser's map library from node_modules into public/map, where the app loads it from when someone opens a map. Run it after updating maplibre-gl.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
const from = 'node_modules/maplibre-gl/', to = 'public/map/';
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs']) writeFileSync(to + f, readFileSync(`${from}dist/${f}`, 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'));
copyFileSync(`${from}dist/maplibre-gl.css`, `${to}maplibre-gl.css`); copyFileSync(`${from}LICENSE.txt`, `${to}LICENSE.txt`); console.log('map library', JSON.parse(readFileSync(`${from}package.json`, 'utf8')).version);
