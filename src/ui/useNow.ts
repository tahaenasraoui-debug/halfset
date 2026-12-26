import { useEffect, useState } from 'react';
/** The time, refreshed on a beat. Reading the clock while drawing could freeze it. */
export function useNow(every: number, on = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return; const i = setInterval(() => setNow(Date.now()), every); return () => clearInterval(i); }, [every, on]);
  return now;
}
