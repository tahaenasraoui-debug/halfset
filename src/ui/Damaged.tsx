import { useState } from 'react';
import { View } from 'react-native';
import { saveText } from '../lib/share';
import { dropDamaged, useDamaged } from '../lib/store';
import { Btn, Card, T } from './kit';

/** Stored data that could not be read is never thrown away quietly. */
export function Damaged() {
  const [saved, setSaved] = useState(false), text = useDamaged();
  if (!text) return null;
  return <Card style={{ gap: 8 }}><T k="med" live>Part of what was saved on this phone is damaged and could not be read, so workouts may be missing here.</T><T k="mute">Save the damaged copy before anything else. An account or a backup file can bring your log back.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind={saved ? 'line' : 'main'} label="Save the copy" onPress={() => { saveText('halfset-damaged.txt', text, 'text/plain').then(() => setSaved(true), () => {}); }} style={{ flex: 1 }} />{saved && <Btn kind="danger" label="Discard it" onPress={dropDamaged} style={{ flex: 1 }} />}</View></Card>;
}
