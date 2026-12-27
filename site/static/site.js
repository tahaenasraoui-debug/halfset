const $ = s => document.querySelector(s), num = n => String(Math.round(n * 100) / 100), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The bar at the top belongs to the film and leaves with it.
new IntersectionObserver(([e]) => document.body.classList.toggle('past', !e.isIntersecting), { rootMargin: '-62% 0px 0px 0px' }).observe($('.walk'));
// Count the helpers, or only the muscles that do the main work.
const helpers = $('#helpers'), told = $('#told'), bars = [...document.querySelectorAll('.bars li')];
helpers.addEventListener('change', () => { const on = helpers.checked; $('.tally').classList.toggle('less', !on); bars.forEach(li => { li.lastElementChild.textContent = on ? li.dataset.all : li.dataset.full; }); told.textContent = on ? told.dataset.on : told.dataset.off; });
// The row of screens. Its film plays while you can see it.
const strip = $('.strip'), prev = $('.prev'), next = $('.next'), spin = $('#spin'), ends = () => { prev.disabled = strip.scrollLeft < 8; next.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8; };
for (const [b, d] of [[prev, -1], [next, 1]]) b.addEventListener('click', () => strip.scrollBy({ left: d * Math.max(300, strip.clientWidth * 0.62), behavior: still ? 'instant' : 'smooth' })); strip.addEventListener('scroll', ends, { passive: true }); addEventListener('resize', ends); ends();
if (still) spin.removeAttribute('autoplay'); else new IntersectionObserver(([e]) => { if (e.isIntersecting) spin.play().catch(() => {}); else spin.pause(); }, { threshold: 0.2 }).observe(spin);
const box = $('#switcher');
fetch(new URL('data.json', import.meta.url)).then(r => r.json()).then(d => {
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
