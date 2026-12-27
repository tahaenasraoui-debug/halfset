import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { GLView } from 'expo-gl';
import { View } from 'react-native';
import * as THREE from 'three';
import model from '../../assets/model/body.bin';
export async function loadModel(): Promise<ArrayBuffer> {
  const a = await Asset.fromModule(model).downloadAsync();
  const b = await new File(a.localUri ?? a.uri).bytes();
  return (b.byteOffset ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b.buffer) as ArrayBuffer;
}
/** Phone version: a native drawing surface. */
export function Surface({ onReady, onFail, sharp = 1, smooth = 4 }: { sharp?: number; smooth?: 0 | 4; onReady: (r: THREE.WebGLRenderer, after: () => void, w: number, h: number) => void; onFail: () => void }) {
  // Fewer points to fill: the surface is made smaller and shown larger.
  const size = `${sharp * 100}%` as const;
  return <View style={{ flex: 1, overflow: 'hidden' }}><GLView style={{ width: size, height: size, transformOrigin: 'top left', transform: [{ scale: 1 / sharp }] }} msaaSamples={smooth} onContextCreate={gl => {
    try {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const canvas = { width: w, height: h, clientWidth: w, clientHeight: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl } as unknown as HTMLCanvasElement;
      const r = new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGL2RenderingContext, alpha: true, antialias: smooth > 0 });
      r.setClearColor(0, 0);
      onReady(r, () => gl.endFrameEXP(), w, h);
    } catch { onFail(); }
  }} /></View>;
}
