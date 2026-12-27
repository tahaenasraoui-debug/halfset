import { startTransition, useEffect, useState, type ReactNode } from 'react';

/** Shows `hold` first and the heavy part a moment later, so a tap is answered at once on a slow phone. */
export function Later({ children, hold = null }: { children: ReactNode; hold?: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const h = setTimeout(() => startTransition(() => setOn(true)), 30); return () => clearTimeout(h); }, []);
  return on ? children : hold;
}
/** Counts from `first` up to `all`, one at a time with a breath between, for lists where every row is heavy. */
export function useSteps(first: number, all: number): number {
  const [n, setN] = useState(first);
  useEffect(() => { if (n >= all) return; const h = setTimeout(() => setN(n + 1), 16); return () => clearTimeout(h); }, [n, all]);
  return Math.min(n, all);
}
