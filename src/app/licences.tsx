import { Linking } from 'react-native';
import LIST from '../data/licences.json';
import { Card, Row, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
const go = (u: string) => { Linking.openURL(u).catch(() => {}); };
export default function Licences() {
  return <Screen title="Open-source software" back>
    <T>Halfset is built with the software below. Thanks to everyone who wrote it.</T>
    <Card style={{ gap: 10 }}>{LIST.map(([name, licence, who]) => <T key={name} k="mute">{`${name}. ${licence}${who ? `. ${who}` : ''}`}</T>)}</Card>
    <Card style={{ gap: 8 }}><T k="h2">MIT licence</T><T k="mute">{MIT}</T></Card>
    <Card><T k="h2">Food list</T><T k="mute">7,448 foods from USDA FoodData Central, SR Legacy, by the U.S. Department of Agriculture, Agricultural Research Service. Public domain. Shortened by us.</T><Row title="FoodData Central" onPress={() => go('https://fdc.nal.usda.gov/')} /></Card>
    <Card><T k="h2">Packaged foods</T><T k="mute">Barcodes and packaged foods are looked up in Open Food Facts, made by its volunteers, under the Open Database License. Its contents are under the Database Contents License.</T><Row title="Open Food Facts" onPress={() => go('https://world.openfoodfacts.org/')} /><Row title="Read the licence" onPress={() => go('https://opendatacommons.org/licenses/odbl/1-0/')} /></Card>
    <Card><T k="h2">Barlow typeface</T><T k="mute">Copyright 2017 The Barlow Project Authors. SIL Open Font License 1.1.</T><Row title="Read the licence" onPress={() => go('https://openfontlicense.org/open-font-license-official-text/')} /></Card>
    <Card><T k="h2">Street map</T><T k="mute">Map pictures by OpenFreeMap, design by OpenMapTiles, data from OpenStreetMap contributors under the Open Database License.</T><Row title="OpenStreetMap copyright" onPress={() => go('https://www.openstreetmap.org/copyright')} /></Card>
    <Card><T k="h2">MapLibre Native</T><T k="mute">BSD 2-Clause. Redistribution and use in source and binary forms, with or without modification, are permitted if the copyright notice, these conditions and the disclaimer are kept. Provided as is, without any warranty.</T><Row title="Read the licence" onPress={() => go('https://github.com/maplibre/maplibre-native/blob/main/LICENSE.md')} /></Card>
    <Card><T k="h2">MapLibre GL JS</T><T k="mute">Draws the street map in the web version. BSD 3-Clause.</T><Row title="Read the licence" onPress={() => go('https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt')} /></Card>
    <Card><T k="h2">Tesseract.js</T><T k="mute">Used in the web version. Apache License 2.0.</T><Row title="Read the licence" onPress={() => go('https://www.apache.org/licenses/LICENSE-2.0')} /></Card>
  </Screen>;
}
