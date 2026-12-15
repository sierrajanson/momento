// Insights page: turns saved entries into charts.
// Everything is built as HTML/SVG strings; any user-provided text goes through esc().
import { MOODS, moodArt } from './moods.js';
import { EMOTIONS, emotionArt } from './emotions.js';

export const ENERGY_LABELS = ['Drained', 'Low', 'Okay', 'Good', 'Energized'];

const MOOD_SCORE = { great: 5, good: 4, okay: 3, down: 2, awful: 1 };
const MOOD_BY_SCORE = { 5: 'great', 4: 'good', 3: 'okay', 2: 'down', 1: 'awful' };
const MIN_DAYS = 14;  // logged days needed before "what lifts & lowers you" appears
const MIN_GROUP = 3;  // days needed on each side of a comparison
const MIN_BIN = 2;    // days needed for a bar in the grouped charts

/* ───────────── small helpers ───────────── */

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');
const toStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return toStr(d); };
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
const fmtDate = (s) => { const d = toDate(s); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const fmt1 = (v) => (v == null ? '–' : v.toFixed(1));
const signed = (v) => `${v > 0.05 ? '+' : v < -0.05 ? '−' : '±'}${Math.abs(v).toFixed(1)}`;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const METRICS = [
  { key: 'mood', name: 'Mood', cls: 's-mood' },
  { key: 'energy', name: 'Energy', cls: 's-energy' },
];

function toRow(date, e) {
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    date,
    mood: MOOD_SCORE[e.mood] ?? null,
    energy: num(e.energy),
    sleep: num(e.sleepMinutes),
    cardio: num(e.cardioMinutes),
    strength: num(e.strengthMinutes),
    water: num(e.water),
    walk: num(e.walkMinutes),
    caffeine: num(e.caffeineMg),
    driving: num(e.drivingMinutes),
    period: !!e.period,
    sick: !!e.sick,
    emotions: Array.isArray(e.emotions) ? e.emotions : [],
  };
}

const values = (rows, key) => rows.map((r) => r[key]).filter((v) => v != null);

function card(title, subtitle, body, extra = '') {
  return `<section class="card viz-card"${extra}>
    <h3 class="viz-title">${title}</h3>
    ${subtitle ? `<p class="viz-sub">${subtitle}</p>` : ''}
    ${body}
  </section>`;
}

function legend(series) {
  if (series.length < 2) return '';
  return `<div class="viz-legend">${series.map((s) =>
    `<span><i class="key ${s.cls}"></i>${s.name}</span>`).join('')}</div>`;
}

function table(headers, rows) {
  return `<details class="viz-table"><summary>View as table</summary>
    <table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </details>`;
}

/* ───────────── main entry ───────────── */

/**
 * @param root      element to render into
 * @param entries   { 'YYYY-MM-DD': entry } — every saved day
 * @param custom    user's custom emotions
 * @param rangeDays 30 | 90 | null (all time)
 * @param today     'YYYY-MM-DD'
 */
export function renderInsights(root, { entries, custom, rangeDays, today }) {
  const all = Object.entries(entries)
    .filter(([date, e]) => e && MOOD_SCORE[e.mood] && date <= today)
    .map(([date, e]) => toRow(date, e))
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  if (!all.length) {
    root.innerHTML = `<section class="card viz-empty">
      <div class="insights-art">${MOODS.map((m, i) =>
        `<span class="hero-bubble" style="animation-delay:${i * 0.18}s">${moodArt(m.id)}</span>`).join('')}</div>
      <h3>Nothing to show yet</h3>
      <p class="subtitle">Log a few days on the calendar and your patterns will start showing up here.</p>
      <a class="btn primary" href="#/calendar">Go to calendar</a>
    </section>`;
    return;
  }

  const byDate = new Map(all.map((r) => [r.date, r]));
  const start = rangeDays ? addDays(today, -(rangeDays - 1)) : all[0].date;
  const rows = all.filter((r) => r.date >= start);
  const hasEnergy = rows.some((r) => r.energy != null);
  const series = hasEnergy ? METRICS : METRICS.slice(0, 1);
  const ctx = { all, byDate, rows, start, today, series, hasEnergy, custom };

  const mounts = [];
  const html = [
    statTiles(ctx),
    overTime(ctx, mounts),
    factorsCard(ctx),
    sleepCard(ctx),
    cycleCard(ctx),
    weekdayCard(ctx),
    emotionsCard(ctx),
  ].join('');
  root.innerHTML = html;
  mounts.forEach((fn) => fn(root));
  wireTooltips(root);
  root.querySelectorAll('[data-metric-switch] button').forEach((b) => b.addEventListener('click', () => {
    const box = b.closest('[data-metric-box]');
    box.dataset.metric = b.dataset.value;
    box.querySelectorAll('[data-metric-switch] button').forEach((x) =>
      x.setAttribute('aria-pressed', String(x === b)));
  }));
}

/* ───────────── stat tiles ───────────── */

function statTiles({ byDate, rows, start, today, hasEnergy }) {
  const span = daysBetween(start, today) + 1;
  const moodAvg = avg(values(rows, 'mood'));
  const energyAvg = avg(values(rows, 'energy'));

  // Streak: consecutive logged days ending today (or yesterday, if today isn't logged yet).
  let d = byDate.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (byDate.has(d)) { streak++; d = addDays(d, -1); }

  const moodFace = moodAvg == null ? '' : `<span class="tile-face">${moodArt(MOOD_BY_SCORE[Math.round(moodAvg)])}</span>`;
  const tile = (label, value, sub, face = '') =>
    `<div class="tile"><p class="tile-label">${label}</p><p class="tile-value">${value}${face}</p><p class="tile-sub">${sub}</p></div>`;

  return `<div class="tiles">
    ${tile('Days logged', rows.length, `of ${span} days`)}
    ${tile('Average mood', fmt1(moodAvg), 'out of 5', moodFace)}
    ${tile('Average energy', hasEnergy ? fmt1(energyAvg) : '–', hasEnergy ? 'out of 5' : 'not tracked yet')}
    ${tile('Current streak', streak, streak === 1 ? 'day' : 'days')}
  </div>`;
}

/* ───────────── mood & energy over time (line chart) ───────────── */

function overTime(ctx, mounts) {
  const { byDate, start, today, series } = ctx;
  const days = [];
  for (let d = start; d <= today; d = addDays(d, 1)) days.push(d);

  const rolling = (key) => days.map((d) => {
    const vals = [];
    for (let i = 0; i < 7; i++) { const v = byDate.get(addDays(d, -i))?.[key]; if (v != null) vals.push(v); }
    return avg(vals);
  });
  const lines = series.map((s) => ({ ...s, data: rolling(s.key) }));

  mounts.push((root) => {
    const box = root.querySelector('#lineChart');
    const draw = () => drawLine(box, days, lines, byDate);
    draw();
    box._redraw = draw;
  });

  const tableRows = days.filter((d) => byDate.has(d)).map((d) => {
    const r = byDate.get(d);
    const i = days.indexOf(d);
    return [fmtDate(d), ...lines.flatMap((l) => [r[l.key] ?? '–', fmt1(l.data[i])])];
  });

  return card('Mood & energy over time',
    'Each line is a 7-day average, so one rough day doesn’t swamp the trend. Hover for daily values.',
    `${legend(series)}<div class="line-chart" id="lineChart"></div>
     ${table(['Day', ...lines.flatMap((l) => [l.name, `${l.name} (7-day avg)`])], tableRows)}`);
}

function drawLine(box, days, lines, byDate) {
  const W = Math.max(280, box.clientWidth);
  const H = 210;
  const m = { l: 22, r: lines.length > 1 ? 58 : 12, t: 10, b: 26 };
  const n = days.length;
  const x = (i) => m.l + (n > 1 ? (i * (W - m.l - m.r)) / (n - 1) : (W - m.l - m.r) / 2);
  const y = (v) => m.t + ((5 - v) / 4) * (H - m.t - m.b);

  let grid = '';
  for (let v = 1; v <= 5; v++) {
    grid += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/>
      <text class="axis" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  const ticks = Math.min(n, W < 420 ? 3 : 5);
  for (let k = 0; k < ticks; k++) {
    const i = ticks === 1 ? 0 : Math.round((k * (n - 1)) / (ticks - 1));
    const anchor = k === 0 ? 'start' : k === ticks - 1 ? 'end' : 'middle';
    grid += `<text class="axis" x="${x(i)}" y="${H - 6}" text-anchor="${anchor}">${fmtDate(days[i])}</text>`;
  }

  let paths = '';
  const ends = [];
  for (const l of lines) {
    let d = '';
    let pen = false;
    l.data.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      pen = true;
    });
    // A lone point has no line, so draw a dot for single-day stretches.
    l.data.forEach((v, i) => {
      if (v != null && l.data[i - 1] == null && l.data[i + 1] == null) {
        paths += `<circle class="${l.cls} fill" cx="${x(i)}" cy="${y(v)}" r="3"/>`;
      }
    });
    paths += `<path class="${l.cls} line" d="${d}"/>`;
    const last = l.data.findLastIndex((v) => v != null);
    if (last >= 0) ends.push({ l, y: y(l.data[last]) });
  }
  // Direct labels at the right edge, nudged apart if they collide.
  let labels = '';
  if (lines.length > 1 && ends.length) {
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    labels = ends.map((e) => `<text class="dlabel" x="${W - m.r + 8}" y="${e.y + 4}">${e.l.name}</text>`).join('');
  }

  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Line chart of 7-day average ${lines.map((l) => l.name.toLowerCase()).join(' and ')}">
    ${grid}${paths}${labels}
    <g class="crosshair" visibility="hidden"><line y1="${m.t}" y2="${H - m.b}"/>
      ${lines.map((l) => `<circle class="${l.cls} fill dot" r="4.5"/>`).join('')}</g>
    <rect class="hit" x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent"/>
  </svg>`;

  const svg = box.querySelector('svg');
  const cross = svg.querySelector('.crosshair');
  const hit = svg.querySelector('.hit');
  const dots = cross.querySelectorAll('.dot');
  const move = (ev) => {
    const rect = svg.getBoundingClientRect();
    const px = ev.clientX - rect.left;
    const i = n > 1 ? Math.max(0, Math.min(n - 1, Math.round(((px - m.l) * (n - 1)) / (W - m.l - m.r)))) : 0;
    cross.setAttribute('visibility', 'visible');
    cross.querySelector('line').setAttribute('x1', x(i));
    cross.querySelector('line').setAttribute('x2', x(i));
    lines.forEach((l, k) => {
      const v = l.data[i];
      dots[k].setAttribute('visibility', v == null ? 'hidden' : 'visible');
      if (v != null) { dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(v)); }
    });
    const r = byDate.get(days[i]);
    const tip = [fmtDate(days[i])];
    for (const l of lines) {
      const day = r?.[l.key];
      const dayText = day == null ? 'not logged'
        : l.key === 'mood' ? `${MOODS.find((md) => md.id === MOOD_BY_SCORE[day]).label} (${day})` : `${day} · ${ENERGY_LABELS[day - 1]}`;
      tip.push(`${l.name}: ${dayText}`, `   7-day avg ${fmt1(l.data[i])}`);
    }
    showTip(tip.join('\n'), ev.clientX, ev.clientY);
  };
  hit.addEventListener('pointermove', move);
  hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hideTip(); });
}

/* ───────────── what lifts & lowers you (diverging bars) ───────────── */

function compare(rows, test, key) {
  const withV = [], withoutV = [];
  for (const r of rows) {
    const t = test(r);
    if (t == null || r[key] == null) continue; // factor unknown for this day
    (t ? withV : withoutV).push(r[key]);
  }
  if (withV.length < MIN_GROUP || withoutV.length < MIN_GROUP) {
    return { ok: false, nWith: withV.length, nWithout: withoutV.length };
  }
  const a = avg(withV), b = avg(withoutV);
  return { ok: true, diff: a - b, a, b, nWith: withV.length, nWithout: withoutV.length };
}

function factorsCard(ctx) {
  const { rows, byDate, series } = ctx;
  const sub = 'How much higher or lower you score on days with each habit, compared with days without.';
  if (rows.length < MIN_DAYS) {
    const left = MIN_DAYS - rows.length;
    return card('What lifts & lowers you', sub,
      `<div class="locked"><div class="progress"><span style="width:${(rows.length / MIN_DAYS) * 100}%"></span></div>
       <p>Log ${plural(left, 'more day')} in this time range to unlock this chart. With fewer days, the patterns are mostly noise.</p></div>`);
  }

  const prev = (r) => byDate.get(addDays(r.date, -1));
  // null (not set / no entry) leaves the day out of that comparison.
  const known = (v, test) => (v == null ? null : test(v));
  const groups = [
    { title: 'Same day', factors: [
      ['Slept 7 hours or more', (r) => (r.sleep == null ? null : r.sleep >= 420)],
      ['Did cardio', (r) => known(r.cardio, (v) => v > 0)],
      ['Did strength training', (r) => known(r.strength, (v) => v > 0)],
      ['Drank 6+ cups of water', (r) => known(r.water, (v) => v >= 6)],
      ['Went for a walk', (r) => known(r.walk, (v) => v > 0)],
      ['Had caffeine', (r) => known(r.caffeine, (v) => v > 0)],
      ['Drove 1 hour or more', (r) => (r.driving == null ? null : r.driving >= 60)],
      ['On my period', (r) => r.period],
      ['Was sick', (r) => r.sick],
    ] },
    { title: 'The next day', factors: [
      ['Cardio the day before', (r) => known(prev(r)?.cardio, (v) => v > 0)],
      ['Strength the day before', (r) => known(prev(r)?.strength, (v) => v > 0)],
      ['6+ cups of water the day before', (r) => known(prev(r)?.water, (v) => v >= 6)],
      ['200+ mg caffeine the day before', (r) => known(prev(r)?.caffeine, (v) => v >= 200)],
      ['Under 6 hours of sleep the day before', (r) => (prev(r)?.sleep == null ? null : prev(r).sleep < 360)],
    ] },
  ];

  const panels = series.map((s) => {
    const results = groups.map((g) => ({
      ...g, res: g.factors.map(([label, test]) => ({ label, ...compare(rows, test, s.key) })),
    }));
    const maxAbs = Math.max(1, ...results.flatMap((g) => g.res.filter((x) => x.ok).map((x) => Math.abs(x.diff))));
    const body = results.map((g) => {
      const sorted = [...g.res].sort((p, q) => (q.ok - p.ok) || ((q.diff ?? 0) - (p.diff ?? 0)));
      return `<p class="frow-group">${g.title}</p>` + sorted.map((f) => {
        if (!f.ok) {
          return `<div class="frow muted"><span class="flabel">${f.label}</span>
            <span class="fnone">Not enough days yet (${f.nWith} with, ${f.nWithout} without)</span></div>`;
        }
        const w = (Math.abs(f.diff) / maxAbs) * 50;
        const pos = f.diff >= 0;
        const tip = `${f.label}\n${s.name} with: ${fmt1(f.a)} (${plural(f.nWith, 'day')})\n${s.name} without: ${fmt1(f.b)} (${plural(f.nWithout, 'day')})`;
        return `<div class="frow" tabindex="0" data-tip="${esc(tip)}">
          <span class="flabel">${f.label}</span>
          <span class="ftrack"><span class="fbar ${pos ? 'lift' : 'drag'}" style="${pos ? 'left' : 'right'}:50%;width:${w}%"></span></span>
          <span class="fval">${signed(f.diff)}</span>
        </div>`;
      }).join('');
    }).join('');
    const tbl = table(['Factor', `${s.name} with`, `${s.name} without`, 'Difference', 'Days with / without'],
      results.flatMap((g) => g.res.map((f) => [f.label, f.ok ? fmt1(f.a) : '–', f.ok ? fmt1(f.b) : '–',
        f.ok ? signed(f.diff) : 'not enough data', `${f.nWith} / ${f.nWithout}`])));
    return `<div class="fpanel" data-for="${s.key}">
      <div class="fscale"><span class="fscale-axis"><span>← lower</span><span>higher →</span></span></div>
      ${body}${tbl}</div>`;
  }).join('');

  const toggle = series.length > 1
    ? `<div class="seg small" data-metric-switch role="group" aria-label="Show effect on">
        ${series.map((s, i) => `<button type="button" data-value="${s.key}" aria-pressed="${i === 0}">${s.name}</button>`).join('')}
      </div>` : '';

  return card('What lifts & lowers you',
    `${sub} These are patterns, not proof, but they’re a good place to start experimenting.`,
    `${toggle}${panels}`, ' data-metric-box data-metric="mood"');
}

/* ───────────── grouped bar charts (sleep, cycle, weekday) ───────────── */

function groupedBars(categories, series, unitWord = 'day') {
  const cols = categories.map((c) => {
    const bars = series.map((s) => {
      const vals = values(c.rows, s.key);
      if (vals.length < MIN_BIN) return `<span class="gbar empty" title="Not enough days"></span>`;
      const v = avg(vals);
      const tip = `${c.label}\n${s.name}: ${fmt1(v)} avg (${plural(vals.length, unitWord)})`;
      return `<span class="gbar ${s.cls}" style="height:${(v / 5) * 100}%" tabindex="0" data-tip="${esc(tip)}"><i>${fmt1(v)}</i></span>`;
    }).join('');
    return `<div class="gcol"><div class="gbars">${bars}</div>
      <div class="glabel">${c.label}<small>${plural(c.rows.length, unitWord)}</small></div></div>`;
  }).join('');
  const grid = [1, 2, 3, 4, 5].map((v) => `<span style="bottom:${(v / 5) * 100}%"><b>${v}</b></span>`).join('');
  return `${legend(series)}<div class="gchart" style="--cols:${categories.length}">
      <div class="ggrid" aria-hidden="true">${grid}</div>${cols}</div>
    ${table(['', ...series.map((s) => `${s.name} (avg)`), 'Days'],
      categories.map((c) => [c.label, ...series.map((s) => {
        const vals = values(c.rows, s.key);
        return vals.length >= MIN_BIN ? fmt1(avg(vals)) : '–';
      }), c.rows.length]))}`;
}

function sleepCard({ rows, series }) {
  const withSleep = rows.filter((r) => r.sleep != null);
  if (withSleep.length < 4) {
    return card('Sleep vs. mood & energy', '',
      `<p class="viz-note">Fill in your sleep on a few more days to see how it affects you.</p>`);
  }
  const bins = [
    { label: 'Under 6h', test: (m) => m < 360 },
    { label: '6–7h', test: (m) => m >= 360 && m < 420 },
    { label: '7–8h', test: (m) => m >= 420 && m < 480 },
    { label: '8h+', test: (m) => m >= 480 },
  ].map((b) => ({ label: b.label, rows: withSleep.filter((r) => b.test(r.sleep)) }));
  return card('Sleep vs. mood & energy',
    'Your average scores grouped by how long you slept. The tallest bars point to your sweet spot.',
    groupedBars(bins, series));
}

function cycleCard({ all, rows, series }) {
  // A cycle starts on a period day whose previous day wasn't a period day.
  const periodDays = new Set(all.filter((r) => r.period).map((r) => r.date));
  const starts = [...periodDays].filter((d) => !periodDays.has(addDays(d, -1))).sort();
  if (!starts.length) {
    return card('Your cycle', '',
      `<p class="viz-note">Mark your period days and this chart will show how your mood and energy shift through your cycle.</p>`);
  }
  const cycleDay = (date) => {
    let s = null;
    for (const st of starts) { if (st <= date) s = st; else break; }
    if (!s) return null;
    const n = daysBetween(s, date) + 1;
    return n <= 45 ? n : null;
  };
  const phases = [
    { label: 'Days 1–5', min: 1, max: 5 },
    { label: 'Days 6–13', min: 6, max: 13 },
    { label: 'Days 14–21', min: 14, max: 21 },
    { label: 'Day 22+', min: 22, max: 45 },
  ].map((p) => ({ label: p.label, rows: rows.filter((r) => { const c = cycleDay(r.date); return c && c >= p.min && c <= p.max; }) }));
  return card('Your cycle',
    'Average scores by cycle day, counted from the first day of each period you’ve logged.',
    groupedBars(phases, series));
}

function weekdayCard({ rows, series }) {
  const cats = DOW.map((label, i) => ({ label, rows: rows.filter((r) => toDate(r.date).getDay() === i) }));
  return card('Day of the week', 'Are some days of the week reliably better than others?', groupedBars(cats, series));
}

/* ───────────── emotions summary ───────────── */

function emotionsCard({ rows, custom }) {
  const defs = new Map([...EMOTIONS, ...custom].map((e) => [e.id, e]));
  const counts = new Map();
  for (const r of rows) for (const id of r.emotions) {
    if (!defs.has(id)) continue;
    const c = counts.get(id) ?? { n: 0, moods: [], energies: [] };
    c.n++; c.moods.push(r.mood); if (r.energy != null) c.energies.push(r.energy);
    counts.set(id, c);
  }
  if (!counts.size) {
    return card('Emotions', '', `<p class="viz-note">Tag emotions on your days to see which ones come up most, and how they line up with your mood.</p>`);
  }
  const overall = avg(values(rows, 'mood'));
  const list = [...counts.entries()].sort((a, b) => b[1].n - a[1].n);
  const max = list[0][1].n;
  const body = list.map(([id, c]) => {
    const em = defs.get(id);
    const m = avg(c.moods);
    const e = avg(c.energies);
    const tip = `${em.label}: ${plural(c.n, 'day')}\nAverage mood on those days: ${fmt1(m)} (overall ${fmt1(overall)})${e != null ? `\nAverage energy: ${fmt1(e)}` : ''}`;
    return `<div class="erow" tabindex="0" data-tip="${esc(tip)}">
      <span class="eart">${emotionArt(em)}</span>
      <span class="ename">${esc(em.label)}</span>
      <span class="etrack"><span class="ebar" style="width:${(c.n / max) * 100}%"></span></span>
      <span class="ecount">${c.n}</span>
      <span class="emood" title="Average mood on these days">mood ${fmt1(m)}</span>
    </div>`;
  }).join('');
  return card('Emotions',
    `How often each emotion came up, and your average mood on those days (overall average: ${fmt1(overall)}).`,
    body + table(['Emotion', 'Days', 'Avg mood', 'Avg energy'],
      list.map(([id, c]) => [defs.get(id).label, c.n, fmt1(avg(c.moods)), fmt1(avg(c.energies))])));
}

/* ───────────── tooltip ───────────── */

let tipEl;
function showTip(text, cx, cy) {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'viz-tip';
    tipEl.setAttribute('role', 'status');
    document.body.append(tipEl);
  }
  tipEl.textContent = text;
  tipEl.hidden = false;
  const { width, height } = tipEl.getBoundingClientRect();
  let left = cx + 14, top = cy - height - 12;
  if (left + width > innerWidth - 8) left = cx - width - 14;
  if (top < 8) top = cy + 16;
  tipEl.style.left = `${Math.max(8, left)}px`;
  tipEl.style.top = `${top}px`;
}
export function hideTip() { if (tipEl) tipEl.hidden = true; }

function wireTooltips(root) {
  root.querySelectorAll('[data-tip]').forEach((el) => {
    el.addEventListener('pointermove', (e) => showTip(el.dataset.tip, e.clientX, e.clientY));
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', () => {
      const r = el.getBoundingClientRect();
      showTip(el.dataset.tip, r.left + r.width / 2, r.top);
    });
    el.addEventListener('blur', hideTip);
  });
}
