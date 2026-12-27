/* What a map can be told, the same on phones and in a browser. Street.tsx draws it on a phone, Street.web.tsx in a browser. */
import type { ReactNode, Ref } from 'react';
import type { Box } from '../lib/route';
export interface Pad { top: number; right: number; bottom: number; left: number }
/** Where to look. What is left out stays as it is. */
export interface Eye { center?: [lon: number, lat: number]; bounds?: Box; zoom?: number; bearing?: number; pitch?: number; pad?: Pad; /** Milliseconds. Nothing means a jump. */ ms?: number; how?: 'linear' | 'ease' | 'fly' }
export interface StreetRef { look: (e: Eye) => void }
export interface LayerSpec { id: string; type: 'line' | 'circle' | 'symbol' | 'fill'; paint?: object; layout?: object; filter?: unknown; minzoom?: number; maxzoom?: number; /** Drawn right under this layer. */ before?: string }
export interface StreetProps {
  /** The look of the map, as text. */ look: string; start: Eye; /** Fingers can move it. */ hands?: boolean; /** Fingers can turn and tilt it too. */ tilt?: boolean; /** 30 pictures a second, which is plenty at running speed and saves battery. */ calm?: boolean;
  /** How far the credit to OpenStreetMap sits from the bottom. */ credit?: number;
  onReady?: () => void; /** This device cannot draw it at all. */ onBroken?: () => void; /** A finger moved it. */ onHand?: () => void; /** It came to rest with this in the middle. */ onRest?: (p: { lat: number; lon: number; zoom: number }) => void;
  children?: ReactNode; ref?: Ref<StreetRef>;
}
export interface ShapeProps { id: string; data: GeoJSON.GeoJSON; layers: LayerSpec[] }
