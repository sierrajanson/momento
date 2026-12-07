// Decorative background art for each theme (generated SVG, no image files needed).

// Small seeded random so the scenery looks the same every visit.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r, a, b) => a + r() * (b - a);
const f = (n) => n.toFixed(1);

/* ─────────────── Forest ─────────────── */

function pine(x, base, h, color) {
  const w = h * 0.55;
  let d = '';
  for (let i = 0; i < 3; i++) {
    const apex = base - h + i * h * 0.22;
    const half = w * (0.26 + i * 0.12);
    const bottom = apex + h * 0.45;
    d += `M${f(x)} ${f(apex)}L${f(x + half)} ${f(bottom)}L${f(x - half)} ${f(bottom)}Z`;
  }
  const tw = w * 0.12;
  d += `M${f(x - tw / 2)} ${f(base - h * 0.12)}h${f(tw)}V${f(base)}h${f(-tw)}Z`;
  return `<path d="${d}" fill="${color}"/>`;
}

function forestGround() {
  const r = rng(7);
  let far = '', near = '', flowers = '';
  for (let i = 0; i < 30; i++) far += pine(between(r, 0, 1440), between(r, 192, 212), between(r, 50, 95), '#A9C08A');
  for (let i = 0; i < 16; i++) near += pine(between(r, 0, 1440), between(r, 252, 268), between(r, 95, 155), '#627F48');
  const petals = ['#F7B267', '#F4845F', '#FFF1C9', '#F2A7B5'];
  for (let i = 0; i < 26; i++) {
    const x = between(r, 0, 1440), y = between(r, 292, 314);
    flowers += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(between(r, 2.5, 4.5))}" fill="${petals[i % 4]}"/>`;
  }
  return `<svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice">
    <path d="M0 200Q240 140 480 180T960 170T1440 160V320H0Z" fill="#D3DFB2"/>
    ${far}
    <path d="M0 250Q300 200 600 240T1200 230T1440 225V320H0Z" fill="#93AE72"/>
    ${near}
    <path d="M0 290Q720 258 1440 290V320H0Z" fill="#577340"/>
    ${flowers}
  </svg>`;
}

function forestSky() {
  const cloud = (x, y, s, cls) =>
    `<g class="cloud ${cls}" transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".75">
      <circle cx="0" cy="20" r="22"/><circle cx="30" cy="8" r="28"/><circle cx="62" cy="18" r="22"/>
      <rect x="-10" y="18" width="84" height="24" rx="12"/></g>`;
  return `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice">
    <circle cx="1180" cy="140" r="110" fill="#FFD98A" opacity=".22"/>
    <circle cx="1180" cy="140" r="62" fill="#FFD27A" opacity=".7"/>
    ${cloud(140, 110, 1.1, 'c1')}${cloud(620, 60, 0.8, 'c2')}${cloud(980, 230, 0.9, 'c3')}
  </svg>`;
}

/* ─────────────── City at night ─────────────── */

function building(x, w, h, base, fill, r, windowChance, litColor) {
  const top = base - h;
  let s = `<rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" fill="${fill}"/>`;
  if (r() < 0.25) s += `<rect x="${f(x + w / 2 - 1)}" y="${f(top - 18)}" width="2" height="18" fill="${fill}"/>`;
  if (r() < 0.2) s += `<rect x="${f(x + w * 0.15)}" y="${f(top - 8)}" width="${f(w * 0.35)}" height="8" fill="${fill}"/>`;
  for (let wy = top + 12; wy < base - 14; wy += 18) {
    for (let wx = x + 8; wx < x + w - 12; wx += 14) {
      const lit = r() < windowChance;
      s += `<rect x="${f(wx)}" y="${f(wy)}" width="6" height="9" rx="1" fill="${lit ? litColor : 'rgba(255,255,255,.05)'}"${lit ? ` opacity="${f(between(r, 0.55, 1))}"` : ''}/>`;
    }
  }
  return s;
}

function cityGround() {
  const r = rng(42);
  let back = '', front = '';
  for (let x = -20; x < 1460;) {
    const w = between(r, 45, 95);
    back += building(x, w, between(r, 140, 250), 320, '#3A3366', r, 0.12, '#F6C97A');
    x += w + between(r, 2, 10);
  }
  for (let x = -30; x < 1460;) {
    const w = between(r, 60, 130);
    front += building(x, w, between(r, 70, 175), 320, '#231E40', r, 0.32, '#FFC86B');
    x += w + between(r, 4, 18);
  }
  return `<svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice">
    ${back}${front}<rect x="0" y="310" width="1440" height="10" fill="#1A1630"/>
  </svg>`;
}

function citySky() {
  const r = rng(3);
  let stars = '';
  for (let i = 0; i < 110; i++) {
    const twinkle = r() < 0.35;
    stars += `<circle cx="${f(between(r, 0, 1440))}" cy="${f(between(r, 0, 620))}" r="${f(between(r, 0.6, 1.9))}"
      fill="#FFF5D6" opacity="${f(between(r, 0.35, 0.9))}"${twinkle ? ` class="twinkle" style="animation-delay:${f(between(r, 0, 4))}s"` : ''}/>`;
  }
  return `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMin slice">
    <defs>
      <mask id="moonMask"><rect width="1440" height="900" fill="#fff"/><circle cx="1172" cy="132" r="44" fill="#000"/></mask>
      <radialGradient id="moonGlow"><stop offset="0" stop-color="#FFE9B8" stop-opacity=".22"/><stop offset="1" stop-color="#FFE9B8" stop-opacity="0"/></radialGradient>
    </defs>
    ${stars}
    <circle cx="1150" cy="150" r="140" fill="url(#moonGlow)"/>
    <circle cx="1150" cy="150" r="48" fill="#FFE9B8" mask="url(#moonMask)"/>
  </svg>`;
}

const SCENES = {
  forest: [forestSky, forestGround],
  city: [citySky, cityGround],
};

export function renderScenery(theme, skyEl, groundEl) {
  const [sky, ground] = SCENES[theme] || SCENES.forest;
  skyEl.innerHTML = sky();
  groundEl.innerHTML = ground();
}
