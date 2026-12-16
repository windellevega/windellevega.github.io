const USER = 'windellevega';
const PROFILE = `https://github.com/${USER}`;
const now = new Date();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fail = (el, what) => {
  el.innerHTML = `<p class="muted">${what} unavailable right now · <a href="${PROFILE}">view on GitHub</a></p>`;
};

// Theme toggle: the new theme ripples out from the icon as a soft-edged circle (View Transitions).
// No API support or reduced motion: instant swap.
const RIPPLE_MS = 1200;
const SOLID = 0.8; // the circle is solid to 80% of its radius and fades out over the rest: lower = blurrier edge
document.querySelector('.theme-toggle').addEventListener('click', (e) => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  const swap = () => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();

  // Coordinates come from the transition's own layer, not getBoundingClientRect: on mobile the transition
  // layer (snapshot containing block) starts under the address bar, the viewport below it, so viewport
  // coordinates put the ripple an address-bar height off (Chrome on Android). Naming the toggle makes the
  // browser report where it placed it.
  const btn = e.currentTarget;
  btn.style.viewTransitionName = 'theme-toggle';
  const t = document.startViewTransition(swap);
  t.finished.finally(() => { btn.style.viewTransitionName = ''; });
  t.ready.then(() => {
    const html = document.documentElement;
    const group = getComputedStyle(html, '::view-transition-group(theme-toggle)');
    const layer = getComputedStyle(html, '::view-transition');
    const { e: gx, f: gy } = new DOMMatrix(group.transform);
    const x = gx + parseFloat(group.width) / 2, y = gy + parseFloat(group.height) / 2;
    const w = parseFloat(layer.width), h = parseFloat(layer.height);
    // oversize the mask so the faded edge has cleared the farthest corner by the end
    const size = (2 * Math.hypot(Math.max(x, w - x), Math.max(y, h - y))) / SOLID;
    const mask = `radial-gradient(closest-side, #000 ${SOLID * 100}%, transparent)`;
    html.animate({
      maskImage: [mask, mask],
      maskSize: ['0px 0px', `${size}px ${size}px`],
      maskPosition: [`${x}px ${y}px`, `${x - size / 2}px ${y - size / 2}px`],
    // fill: hold the full-screen mask until the transition tears down, or the hidden CSS mask flashes back for a frame
    }, { duration: RIPPLE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards', pseudoElement: '::view-transition-new(root)' });
  });
});

// Section tiles: light up the tile for the section crossing mid-screen (the hero lights the home tile).
// The amber block slides from the old tile to the new one.
const tiles = [...document.querySelectorAll('.tiles a')];
const hl = document.querySelector('.tile-hl');
// entrance stagger; the highlight block has no --i, so it lands with the first tile
document.querySelectorAll('.tiles > :not(.tile-hl)').forEach((t, i) => t.style.setProperty('--i', i));
let lit = null;
const light = (hash) => {
  lit = hash;
  const on = tiles.find((t) => t.hash === hash);
  tiles.forEach((t) => t.classList.toggle('on', t === on));
  // size from the tile itself, so it follows the smaller tiles on narrow screens
  Object.assign(hl.style, { top: `${on.offsetTop}px`, width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px`, opacity: 1 });
};
addEventListener('resize', () => lit && light(lit));
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) light(e.target === document.querySelector('.hero') ? '#top' : `#${e.target.id}`);
}, { rootMargin: '-45% 0px -50% 0px' });
document.querySelectorAll('.hero, section.sheet').forEach((s) => spy.observe(s));

// Scroll reveal: each sheet's blocks fade up in sequence each time it comes on screen.
// No JS or reduced motion: no .reveal class, so everything shows as static HTML.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('reveal');
  // Show when the sheet crosses mid-screen (where its content sits), not at its top edge, so the
  // animation plays in view. Reset once fully off screen, so it replays on every visit and
  // tile jumps that pass through a sheet don't use its animation up.
  const reveal = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) e.target.classList.add('in');
  }, { rootMargin: '-45% 0px -50% 0px' });
  const reset = new IntersectionObserver((entries) => {
    for (const e of entries) if (!e.isIntersecting) e.target.classList.remove('in');
  });
  document.querySelectorAll('section.sheet').forEach((s) => {
    s.querySelectorAll('h2, .timeline li, .axis, :scope > .rows > li,.parts, .heatmap, .gh-split > div, .foot')
      .forEach((el, i) => el.style.setProperty('--i', i));
    reveal.observe(s);
    reset.observe(s);
  });
}

document.getElementById('year').textContent = now.getFullYear();

// Hero terminal: type each command, then show its output. Static HTML is the no-JS / reduced-motion state.
(async () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // skip lines hidden on mobile, or they'd type invisibly as a blank pause
  const lines = [...document.querySelectorAll('.term-body p')].filter((p) => p.getClientRects().length);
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
      cells += `<rect x="${x}" y="${y}" width="${C}" height="${C}" class="${cls}" style="--c:${i}"><title>${c.count} on ${c.date}</title></rect>`;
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
    // --s/--w: where each segment starts and how wide it is (%), so the bar fills left to right as one sweep
    let cum = 0;
    const bar = top.map(([, n], i) => {
      const w = (n / total) * 100;
      const seg = `<span style="width:${w}%;background:${shade(i)};--s:${cum};--w:${w}"></span>`;
      cum += w;
      return seg;
    }).join('');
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
