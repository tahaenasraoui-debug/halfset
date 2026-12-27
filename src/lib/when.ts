/** Dates and numbers the way the phone writes them. Making a formatter is slow, above all on a cheap Android phone, so each kind is made once and kept. */
const KINDS = {
  /** 3 Jan */ day: { day: 'numeric', month: 'short' }, /** Sat 3 Jan */ week: { weekday: 'short', day: 'numeric', month: 'short' }, /** 3 Jan 2026 */ year: { day: 'numeric', month: 'short', year: 'numeric' }, /** 3 Jan 26 */ short: { day: 'numeric', month: 'short', year: '2-digit' },
  /** Sat 3 Jan 2026 */ full: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, /** 3 January 2026 */ long: { day: 'numeric', month: 'long', year: 'numeric' }, /** January 2026 */ month: { month: 'long', year: 'numeric' }, /** S */ letter: { weekday: 'narrow' },
  /** 07:05 */ clock: { hour: '2-digit', minute: '2-digit' }, /** 7:05 */ time: { hour: 'numeric', minute: '2-digit' }, /** 3 Jan, 07:05 */ stamp: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }, /** Saturday 3 January, 7:05 */ said: { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }, /** 3 Jan 2026, 07:05 */ both: { dateStyle: 'medium', timeStyle: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;
export type When = keyof typeof KINDS;
let made: Partial<Record<When, Intl.DateTimeFormat>> = {}, zone = 0, count: Intl.NumberFormat | null = null;
export function when(at: number, kind: When): string {
  // A flight to another time zone starts over, or the clock would stay at home.
  const z = new Date().getTimezoneOffset(); if (z !== zone) { made = {}; zone = z; }
  return (made[kind] ??= new Intl.DateTimeFormat(undefined, KINDS[kind])).format(at);
}
/** 2,580 */
export const many = (n: number): string => (count ??= new Intl.NumberFormat()).format(n);
