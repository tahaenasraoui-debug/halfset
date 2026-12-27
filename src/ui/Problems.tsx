import { useState } from 'react';
import { View } from 'react-native';
import { forgetProblems, problems, problemText } from '../lib/problems';
import { shareText } from '../lib/share';
import { Btn, Icon, Line, Row, T } from './kit';

/** What went wrong lately, for someone who wants to report it. Nothing is sent by itself. */
export function Problems({ onMsg }: { onMsg: (s: string) => void }) {
  const [list, setList] = useState(problems), [open, setOpen] = useState(false);
  if (!list.length) return null;
  return <View><Line /><Row icon="bug-outline" title="Problems" sub={`${list.length} noted, and sent nowhere`} open={open} onPress={() => setOpen(!open)} right={<Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />} />
    {open && <View style={{ gap: 8, paddingBottom: 10 }}><T k="mute">This is all a report contains. There is nothing about you or your training in it.</T><T k="mute" lines={14}>{problemText()}</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn kind="line" label="Clear" say="Clear the noted problems" onPress={() => { forgetProblems(); setList([]); }} style={{ flex: 1 }} /><Btn kind="line" icon="share-outline" label="Share" say="Share the noted problems" onPress={() => { shareText(problemText()).then(onMsg, () => onMsg('That did not work. Try again.')); }} style={{ flex: 1 }} /></View></View>}
  </View>;
}
