const $ = s => document.querySelector(s), num = n => String(Math.round(n * 100) / 100);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, spin = $('#spin');
if (spin && still) { spin.removeAttribute('autoplay'); spin.pause(); }
const box = $('#switcher');
if (box) fetch('/data.json').then(r => r.json()).then(d => {
  const by = Object.fromEntries(d.splits.map(s => [s.id, s])), from = by.fb3.sets, sel = $('#all');
  const show = s => {
    let moved = 0;
    document.querySelectorAll('.vol tbody tr').forEach(r => { const i = +r.dataset.i, off = s.sets[i] - from[i]; r.cells[2].textContent = num(s.sets[i]); r.classList.toggle('moved', off !== 0); if (off) moved++; });
    $('#to').textContent = s.name;
    $('#sum').textContent = s.id === 'fb3' ? 'This is the starting split. Pick another one.' : moved ? `${moved} muscle${moved > 1 ? 's' : ''} moved, none by more than 1 set. Everything else is identical.` : 'Every muscle keeps exactly the same number of sets.';
  };
  box.addEventListener('change', e => { const s = by[e.target.value]; if (!s) return; if (e.target === sel) document.querySelectorAll('.picks input').forEach(x => { x.checked = x.value === s.id; }); else sel.value = s.id; show(s); });
  const first = box.querySelector('input:checked'); if (first) show(by[first.value]);
  // Lift search
  const q = $('#lift'), out = $('#hits'), said = $('#count'), plain = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const L = d.lifts.map(l => ({ l, n: plain(l.n), t: plain([l.n, l.q, ...l.a].join(' ')) }));
  const look = () => {
    const w = plain(q.value).split(' ').filter(Boolean), w1 = w.map(x => x.length > 3 ? x.replace(/s$/, '') : x);
    const hit = w1.length ? L.filter(x => w1.every(y => x.t.includes(y))).sort((a, b) => w1.filter(y => b.n.includes(y)).length - w1.filter(y => a.n.includes(y)).length || a.n.length - b.n.length) : [];
    out.replaceChildren(...hit.slice(0, 5).map(({ l }) => {
      const li = document.createElement('li'), b = document.createElement('b'), m = document.createElement('div'), p = document.createElement('p');
      b.textContent = l.n; m.textContent = l.m.map(([i, k]) => `${d.groups[i]} ${num(k)}`).join(', '); p.textContent = l.c; li.append(b, m, p); return li;
    }));
    said.textContent = !w1.length ? '' : hit.length > 5 ? `${hit.length} lifts match. Showing 5.` : hit.length ? `${hit.length} ${hit.length > 1 ? 'lifts match' : 'lift matches'}.` : 'Not in the list. You can add your own lift in the app and set what it counts toward.';
  };
  q.addEventListener('input', look); look();
}).catch(() => { $('#sum').textContent = 'The numbers did not load. Reload the page to try again.'; });
