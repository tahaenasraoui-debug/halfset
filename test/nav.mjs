// Split, Volume, Exercises and Log are pages opened from Lift. Everything else is a tab.
const PAGES = { Split: '/plan', Volume: '/volume', Exercises: '/exercises', Log: '/log' };
export async function goTab(p, n) {
  const see = (r, name) => p.getByRole(r, { name, exact: true }).filter({ visible: true }), home = new URL(p.url()).origin;
  if (PAGES[n]) { const b = see('button', n); if (await b.count()) return b.last().click(); await p.goto(home + PAGES[n]); return p.waitForTimeout(700); }
  if (n === 'Train') { if (!(await see('tab', 'Lift').count())) { await p.goto(home); await p.waitForTimeout(700); } return see('tab', 'Lift').last().click(); }
  await p.getByRole('tab', { name: n }).filter({ visible: true }).last().click();
}
