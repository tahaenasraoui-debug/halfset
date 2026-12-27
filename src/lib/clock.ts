/** "23:10", "2310", "7", "11.10 pm" as minutes after midnight, or null. */
export function parseClock(s: string): number | null {
  const m = s.trim().toLowerCase().match(/^(\d{1,2})(?:[:.h ]?(\d{2}))?\s*(a|p)?\.?m?\.?$/); if (!m) return null; let h = Number(m[1]); const min = Number(m[2] ?? 0); if (min > 59) return null;
  if (m[3]) { if (h < 1 || h > 12) return null; h = (h % 12) + (m[3] === 'p' ? 12 : 0); } return h > 23 ? (h === 24 && !min ? 0 : null) : h * 60 + min;
}
