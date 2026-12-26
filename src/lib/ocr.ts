import { readLines } from '../../modules/text-reader';
import { EXERCISES } from '../data/exercises';
import type { TextLine } from './importer';
const words = [...new Set(EXERCISES.flatMap(e => [e.name, ...e.aka]).flatMap(n => n.split(/[^A-Za-z]+/)).filter(w => w.length > 3))];
/** Runs on the phone. The picture is not uploaded. */
export const readImage = (uri: string): Promise<TextLine[]> => readLines(uri, words);
