import { View } from 'react-native';
import { Linking } from 'react-native';
import { Btn, Card, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
/** Read as abstracts through Europe PMC. Keep each claim no stronger than the paper. */
const S: [string, string, string, string][] = [
  ['Half a set for indirect work', 'Across 67 studies, counting indirect sets as half fitted the results best. More weekly sets meant more growth, with less added by each one.', 'Pelland and others, 2026', '10.1007/s40279-025-02344-w'],
  ['Changing the split', 'With weekly volume matched, split and full body routines gave similar growth and strength in 14 studies.', 'Ramos-Campo and others, 2024', '10.1519/jsc.0000000000004774'],
  ['About 11 sets in one session', 'Past roughly 11 sets for a muscle in one session, counted this way, extra growth could no longer be detected.', 'Remmert and others, 2026', '10.1007/s40279-026-02590-6'],
  ['Rest between sets', 'For muscle size, resting over a minute gave a small benefit. Going past 90 seconds added nothing clear.', 'Singer and others, 2024', '10.3389/fspor.2024.1429789'],
  ['How hard a set is', 'Growth went up as sets ended closer to failure. Strength did not depend on it much.', 'Robinson and others, 2024', '10.1007/s40279-024-02069-2'],
  ['Heavy or light', 'Sets taken to failure built similar size across loads. Heavy ones were better for max strength.', 'Schoenfeld and others, 2017', '10.1519/jsc.0000000000002200'],
  ['A week off', 'One full week off in the middle of a program did not help growth, and lower-body strength ended slightly behind.', 'Coleman and others, 2024', '10.7717/peerj.16777'],
  ['Running and lifting', 'Adding endurance work did not reduce size or max strength. Explosive strength dropped slightly, more when both were in one session.', 'Schumann and others, 2022', '10.1007/s40279-021-01587-7'],
  ['Protein', 'Eating more protein helped lifters gain muscle, with no clear extra gain past about 1.6 g per kg of body weight a day.', 'Morton and others, 2018', '10.1136/bjsports-2017-097608'],
];
export default function Sources() {
  return <Screen title="Where the numbers come from" back>
    <T>These are averages over groups of people. Your own log is better evidence about you.</T>
    <Card style={{ gap: 18 }}>{S.map(([h, x, who, doi]) => <View key={doi} style={{ gap: 2 }}><T k="h2">{h}</T><T>{x}</T><Btn kind="text" icon="open-outline" label={who} onPress={() => { Linking.openURL(`https://doi.org/${doi}`).catch(() => {}); }} style={{ alignSelf: 'flex-start' }} /></View>)}</Card>
    <Card style={{ gap: 8 }}><T k="h2">Other numbers</T><T>The line of 150 minutes of running a week is what the World Health Organization advises adults for moderate activity.</T><T>Vitamin and mineral percentages use the daily values of the U.S. Food and Drug Administration.</T><T>How fast the animal grows and changes is our own rule for showing steady training. It does not measure your real muscles, lungs, stomach or brain.</T><T k="mute">Food and sleep numbers are a log, not medical advice. If eating or sleeping is a struggle, talk to a doctor.</T></Card>
  </Screen>;
}
