import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Linking, View } from 'react-native';
import { goodCode, longCode } from '../lib/barcode';
import { Btn, T } from './kit';
import { useTheme } from './theme';
export const canScan = true;
/** Reads one barcode, then stops. No picture is taken or kept. */
export function Scan({ onCode }: { onCode: (c: string) => void }) {
  const [p, ask] = useCameraPermissions(), got = useRef(false), t = useTheme();
  if (!p) return null;
  if (!p.granted) return <View style={{ gap: 10 }}><T>The camera is only used to read the barcode. No picture is kept.</T><Btn label={p.canAskAgain ? 'Allow the camera' : 'Open phone settings'} onPress={() => { if (p.canAskAgain) ask(); else Linking.openSettings().catch(() => {}); }} /></View>;
  return <View style={{ height: 260, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' }}>
    <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={e => { const raw = e.data.replace(/\D/g, ''), c = /upc_?e/i.test(String(e.type)) ? longCode(raw) : raw; if (got.current || !goodCode(c)) return; got.current = true; onCode(c); }} />
    <View pointerEvents="none" style={{ position: 'absolute', left: '12%', right: '12%', top: '30%', bottom: '30%', borderWidth: 3, borderRadius: 10, borderColor: t.hot }} />
  </View>;
}
