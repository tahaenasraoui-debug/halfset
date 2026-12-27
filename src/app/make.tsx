import { router } from 'expo-router';
import { useRef } from 'react';
import { replacePlan } from '../lib/session';
import { Maker } from '../ui/Maker';

export { ErrorBoundary } from '../ui/Crash';
export default function Make() {
  const went = useRef(false);
  return <Maker title="Make a program" back action="Use this program" use={p => { if (went.current) return; went.current = true; replacePlan(p); router.dismissTo('/plan'); }} />;
}
