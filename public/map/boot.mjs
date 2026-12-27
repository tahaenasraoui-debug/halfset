// Hands the map library to the app. It is a separate file so that nobody downloads it before opening a map.
import * as lib from './maplibre-gl.mjs';
window.halfsetMap = lib; window.dispatchEvent(new Event('halfset:map'));
