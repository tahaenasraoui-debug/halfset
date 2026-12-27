import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import model from '../../assets/model/body.bin';
export const loadModel = async (): Promise<ArrayBuffer> => (await fetch(Asset.fromModule(model).uri)).arrayBuffer();
export function Surface({ onReady, onFail, sharp = 1, smooth = 4 }: { sharp?: number; smooth?: 0 | 4; onReady: (r: THREE.WebGLRenderer, after: () => void, w: number, h: number) => void; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!; const k = Math.min(2, window.devicePixelRatio || 1) * sharp;
    try { const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: smooth > 0 }); r.setClearColor(0, 0); onReady(r, () => {}, c.clientWidth * k, c.clientHeight * k); } catch { onFail(); }
  }, []);
  return <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />;
}
