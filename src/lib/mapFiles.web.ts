import type { Area } from './offmap';
/* The browser version has no street map, so there is nothing to save. */
export const canSave = false;
export interface Job { id: string; part: number; bytes: number }
const none: Area[] = [];
export const useAreas = (): Area[] => none;
export const useJob = (): Job | null => null;
export const newArea = (name: string, lat: number, lon: number, km: number): Area => ({ id: 'm0000', name, lat, lon, km, at: 0, bytes: 0, done: false, tiles: '' });
export const saveArea = async (_: Area): Promise<string | null> => null;
export const stopSaving = () => {};
export const dropArea = (_: string) => {};
export const dropMaps = () => {};
export const savedStyle = (_: { lat: number; lon: number }[], _d: boolean): object | null => null;
export const whereAmI = async (_: boolean): Promise<{ lat: number; lon: number } | null> => null;
