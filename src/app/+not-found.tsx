import { router } from 'expo-router';
import { Btn, Screen, T } from '../ui/kit';

export { ErrorBoundary } from '../ui/Crash';
export default function NotFound() { return <Screen title="Not found" back footer={<Btn label="Go to Train" onPress={() => router.replace('/')} />}><T>That link does not lead anywhere in Halfset.</T></Screen>; }
