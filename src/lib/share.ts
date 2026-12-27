import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
/** Exports and picked files leave copies in the app's cache. */
export function clearCopies() {
  try { for (const f of Paths.cache.list()) if (/^(halfset-|ImagePicker|DocumentPicker)/.test(f.name)) f.delete(); } catch {}
}
export async function saveText(name: string, text: string, mime: string) {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create(); await f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: mime });
}
/** Returns what to tell the user, if anything. */
export async function shareText(message: string): Promise<string> { await Share.share({ message }); return ''; }
