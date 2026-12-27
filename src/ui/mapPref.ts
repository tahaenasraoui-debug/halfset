const K = 'halfset:nomap';
export const mapOn = (): boolean => { try { return localStorage.getItem(K) !== '1'; } catch { return true; } };
export const setMapOn = (on: boolean) => { try { if (on) localStorage.removeItem(K); else localStorage.setItem(K, '1'); } catch {} };
const K3 = 'halfset:buildings';
export const map3d = (): boolean => { try { return localStorage.getItem(K3) !== '0'; } catch { return true; } };
export const setMap3d = (on: boolean) => { try { localStorage.setItem(K3, on ? '1' : '0'); } catch {} };
