import { Linking, Platform } from 'react-native';
import { SPLITS } from '../data/splits';
import { Btn, Card, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
/** The app stores want tips to go through their own payments, so the link only shows in the browser. */
const TIP = Platform.OS === 'web' ? process.env.EXPO_PUBLIC_TIP_URL ?? '' : '';
export default function Support() {
  return (
    <Screen title="Support Halfset" back>
      <T>{`Halfset is free. All ${SPLITS.length} splits, every lift, everything. No ads, no subscription, nothing locked.`}</T>
      <Card style={{ gap: 6 }}><T k="h2">If you want to help</T><T>Tell someone at your gym about it.</T><T>Report anything that is slow, wrong or annoying.</T><T>Leave an honest review where you got it.</T></Card>
      {/^https:\/\//.test(TIP) && <Card style={{ gap: 8 }}><T k="h2">Leave a tip</T><T>A tip helps pay for running the app. It unlocks nothing, because nothing is locked.</T><Btn kind="line" label="Leave a tip" onPress={() => { Linking.openURL(TIP).catch(() => {}); }} /></Card>}
    </Screen>
  );
}
