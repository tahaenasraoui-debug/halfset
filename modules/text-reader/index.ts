import { requireNativeModule } from 'expo';
export interface NativeLine { text: string; x: number; y: number; w: number; h: number }
/** words: names the reader should expect, such as "Kelso". Used on iPhone. */
export const readLines = (uri: string, words: string[]): Promise<NativeLine[]> => requireNativeModule('TextReader').read(uri, words);
