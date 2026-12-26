import * as SecureStore from 'expo-secure-store';
/** The sign-in key. iPhone Keychain or Android Keystore, and it never moves to another device through a backup. */
const K = 'halfset.token', opt: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
export const readToken = (): Promise<string | null> => SecureStore.getItemAsync(K, opt).catch(() => null);
export const saveToken = (t: string): Promise<void> => SecureStore.setItemAsync(K, t, opt);
export const dropToken = (): Promise<void> => SecureStore.deleteItemAsync(K, opt).catch(() => {});
