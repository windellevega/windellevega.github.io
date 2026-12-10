const USER = 'windellevega';
const PROFILE = `https://github.com/${USER}`;
const now = new Date();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fail = (el, what) => {
  el.innerHTML = `<p class="muted">${what} unavailable right now · <a href="${PROFILE}">view on GitHub</a></p>`;
};

document.querySelector('.theme-toggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
});

// Section tiles: light up the tile for the section crossing mid-screen.
const tiles = [...document.querySelectorAll('.tiles a')];
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) tiles.forEach((t) => t.classList.toggle('on', t.hash === `#${e.target.id}`));
  }
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('section.sheet').forEach((s) => spy.observe(s));
// At the top (hero), no section tile is lit.
new IntersectionObserver(([e]) => { if (e.isIntersecting) tiles.forEach((t) => t.classList.remove('on')); },
  { rootMargin: '-45% 0px -50% 0px' }).observe(document.querySelector('.hero'));

document.getElementById('year').textContent = now.getFullYear();

// Hero terminal: type each command, then show its output. Static HTML is the no-JS / reduced-motion state.
(async () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lines = [...document.querySelectorAll('.term-body p')];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  lines.forEach((p) => p.classList.add('hide'));
  await wait(400);
  for (const p of lines) {
    p.classList.remove('hide');
    if (p.hasAttribute('data-type')) {
      const text = p.textContent;
      p.textContent = '';
      for (const ch of text) { p.textContent += ch; await wait(55); }
      await wait(250);
    } else {
      await wait(120);
    }
  }
})();
// Experience timeline: bars from data-from/data-to (no data-to = present), year ticks on the axis.
const START = new Date(2014, 0, 1);
const span = now - START;
const pct = (d) => ((d - START) / span) * 100;
const ym = (s) => { const [y, m] = s.split('-').map(Number); return new Date(y, m - 1, 1); };

document.querySelectorAll('.timeline li').forEach((li) => {
  const bar = li.querySelector('.bar');
  const from = pct(ym(li.dataset.from));
  const to = li.dataset.to ? pct(ym(li.dataset.to)) : 100;
  bar.style.left = `${from}%`;
  bar.style.width = `${to - from}%`;
  if (!li.dataset.to) bar.classList.add('open');
});

const axis = document.querySelector('.axis');
for (let y = 2014; y <= now.getFullYear(); y += 2) {
  axis.insertAdjacentHTML('beforeend', `<span class="tick" style="left:${pct(new Date(y, 0, 1))}%">${y}</span>`);
}

// Contribution heatmap. The public API mirrors the profile graph, so private counts show once enabled on GitHub.
(async () => {
  const el = document.getElementById('gh-heatmap');
  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`);
    if (!res.ok) throw new Error(res.status);
    const { total, contributions } = await res.json();
    document.getElementById('gh-total').textContent =
      `${(total.lastYear ?? 0).toLocaleString('en-US')} contributions in the last year`;

    const C = 11, G = 3, TOP = 16, LEFT = 24;
    const offset = new Date(contributions[0].date).getUTCDay();
    const last = contributions.length - 1;
    let cells = '', months = '', lastMonth = -1;

    contributions.forEach((c, i) => {
      const idx = i + offset, col = Math.floor(idx / 7), row = idx % 7;
      const x = LEFT + col * (C + G), y = TOP + row * (C + G);
      const cls = `l${c.level}${i === last ? ' today' : ''}`;
      cells += `<rect x="${x}" y="${y}" width="${C}" height="${C}" class="${cls}"><title>${c.count} on ${c.date}</title></rect>`;
      const m = new Date(c.date).getUTCMonth();
      if (row === 0 && m !== lastMonth) {
        lastMonth = m;
        months += `<text x="${x}" y="10">${new Date(c.date).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}</text>`;
      }
    });
    const days = ['Mon', 'Wed', 'Fri'].map((d, i) => `<text x="0" y="${TOP + (i * 2 + 1) * (C + G) + 9}">${d}</text>`).join('');
    const w = LEFT + Math.ceil((last + 1 + offset) / 7) * (C + G);
    el.innerHTML = `<svg viewBox="0 0 ${w} ${TOP + 7 * (C + G)}" role="img" aria-label="Contribution heatmap for the last year">${months}${days}${cells}</svg>`;
  } catch {
    fail(el, 'Contribution graph');
  }
})();

// Languages, counted by repo across non-fork repos. languages.json (from update-languages.sh) includes private
// repos; if it can't be read (e.g. opened as file://), fall back to the public repos from the API.
const langCounts = async () => {
  try {
    const res = await fetch('languages.json');
    if (res.ok) return (await res.json()).counts;
  } catch {}
  const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100`);
  if (!res.ok) throw new Error(res.status);
  const counts = {};
  (await res.json()).filter((r) => !r.fork && r.language).forEach((r) => { counts[r.language] = (counts[r.language] || 0) + 1; });
  return counts;
};
(async () => {
  const el = document.getElementById('gh-langs');
  try {
    const counts = await langCounts();
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    if (!total) throw new Error('empty');
    // ponytail: top 5 + "Other"; one accent for the lead language, ink steps for the rest
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((a, [, n]) => a + n, 0);
    if (rest) top.push(['Other', rest]);
    const shade = (i) => (i === 0 ? 'var(--accent)' : `rgba(var(--ink-rgb),${0.75 - i * 0.12})`);
    const bar = top.map(([, n], i) => `<span style="width:${(n / total) * 100}%;background:${shade(i)}"></span>`).join('');
    const list = top.map(([l, n], i) =>
      `<li><span><span class="swatch" style="background:${shade(i)}"></span>${esc(l)}</span><span class="num">${Math.round((n / total) * 100)}%</span></li>`).join('');
    el.innerHTML = `<div class="langbar" aria-hidden="true">${bar}</div><ul class="langs">${list}</ul>`;
  } catch {
    fail(el, 'Language data');
  }
})();

// Recent public pushes (GitHub keeps 90 days of public events).
(async () => {
  const el = document.getElementById('gh-activity');
  try {
    const res = await fetch(`https://api.github.com/users/${USER}/events/public?per_page=100`);
    if (!res.ok) throw new Error(res.status);
    const pushes = (await res.json()).filter((e) => e.type === 'PushEvent').slice(0, 6);
    if (!pushes.length) {
      el.innerHTML = `<li class="muted">No public pushes in the last 90 days. Most of my work lives in private repos.</li>`;
      return;
    }
    el.innerHTML = pushes.map((e) => {
      const msg = e.payload.commits?.at(-1)?.message.split('\n')[0] || `Pushed to ${e.payload.ref?.replace('refs/heads/', '') ?? 'a branch'}`;
      const date = new Date(e.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `<li><span class="msg"><a href="https://github.com/${esc(e.repo.name)}">${esc(msg)}</a><span class="repo">${esc(e.repo.name)}</span></span><span class="num">${date}</span></li>`;
    }).join('');
  } catch {
    el.innerHTML = '';
    el.insertAdjacentHTML('beforeend', `<li class="muted">Activity unavailable right now · <a href="${PROFILE}">view on GitHub</a></li>`);
  }
})();
