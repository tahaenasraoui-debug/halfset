export interface Copy { name: string; at: number; lifts: number; runs: number; bytes: number }
/** A browser has no place of its own for files, so there the backup file is the only copy. */
export const canCopy = false, canFolder = false;
export const copies = (): Copy[] => [];
export const readCopy = async (_: Copy): Promise<string> => '';
export const autoCopy = (_ = false): boolean => false;
export const folder = (): { name: string; at: number; bad: boolean } | null => null;
export const pickFolder = async (): Promise<string> => '';
export const dropFolder = () => {};
export const dropCopies = () => {};
export const watchCopies = (): (() => void) => () => {};
