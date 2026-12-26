import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import model from '../../assets/model/body.glb';
export async function loadModel(): Promise<ArrayBuffer> {
  const a = await Asset.fromModule(model).downloadAsync();
  const b = await new File(a.localUri ?? a.uri).bytes();
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}
/** Phone version: a native drawing surface. */
export function Surface({ onReady, onFail }: { onReady: (r: THREE.WebGLRenderer, after: () => void, w: number, h: number) => void; onFail: () => void }) {
  return <GLView style={{ flex: 1 }} msaaSamples={4} onContextCreate={gl => {
    try {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const canvas = { width: w, height: h, clientWidth: w, clientHeight: h, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl } as unknown as HTMLCanvasElement;
      const r = new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGL2RenderingContext, alpha: true, antialias: true });
      r.setClearColor(0, 0);
      onReady(r, () => gl.endFrameEXP(), w, h);
    } catch { onFail(); }
  }} />;
}
