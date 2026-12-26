/** In a browser the key is only kept in memory, so a script that slips in later finds nothing saved. */
let t: string | null = null;
export const readToken = async (): Promise<string | null> => t;
export const saveToken = async (x: string): Promise<void> => { t = x; };
export const dropToken = async (): Promise<void> => { t = null; };
