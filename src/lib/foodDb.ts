import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import file from '../../assets/data/foods.bin';
import { PLAIN } from '../data/plainFoods';
import { readBookGently, type Book } from './food';
let book: Promise<Book> | null = null;
/** The built-in foods, read once and only when the food screen needs them. */
export const loadBook = (): Promise<Book> => (book ??= (async () => { const a = await Asset.fromModule(file).downloadAsync(); return readBookGently(await new File(a.localUri ?? a.uri).text(), PLAIN); })().catch(e => { book = null; throw e; }));
