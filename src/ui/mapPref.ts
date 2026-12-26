const K = 'halfset:nomap';
export const mapOn = (): boolean => { try { return localStorage.getItem(K) !== '1'; } catch { return true; } };
export const setMapOn = (on: boolean) => { try { if (on) localStorage.removeItem(K); else localStorage.setItem(K, '1'); } catch {} };
