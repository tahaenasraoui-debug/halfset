import { Asset } from 'expo-asset';
import file from '../../assets/data/foods.bin';
import { PLAIN } from '../data/plainFoods';
import { readBookGently, type Book } from './food';
let book: Promise<Book> | null = null;
export const loadBook = (): Promise<Book> => (book ??= (async () => { const r = await fetch(Asset.fromModule(file).uri); if (!r.ok) throw new Error('foods'); return readBookGently(await r.text(), PLAIN); })().catch(e => { book = null; throw e; }));
