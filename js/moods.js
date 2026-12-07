// ─────────────────────────────────────────────────────────────
//  🎨  MOODS: swap in your own art here!
// ─────────────────────────────────────────────────────────────
//  To use your own drawings, drop image files (PNG/SVG/WebP, square,
//  transparent background works best) into assets/moods/ and set
//  `image` on each mood, e.g.  image: 'assets/moods/great.png'
//  When `image` is null, the built-in bubble art below is used.
//
//  Note: the mood `id`s are what's saved in the database (and checked
//  in firestore.rules), so keep them the same if you rename labels.
// ─────────────────────────────────────────────────────────────

export const MOODS = [
  { id: 'great', label: 'Amazing', color: '#FFA15C', image: null },
  { id: 'good',  label: 'Good',    color: '#FFD36B', image: null },
  { id: 'okay',  label: 'Okay',    color: '#A9D49B', image: null },
  { id: 'down',  label: 'Down',    color: '#93C6EA', image: null },
  { id: 'awful', label: 'Awful',   color: '#AFA2DE', image: null },
];

// Little red flower shown on calendar bubbles for period days.
// Set to an image path (e.g. 'assets/moods/flower.png') to use your own art.
export const PERIOD_IMAGE = null;

export const getMood = (id) => MOODS.find((m) => m.id === id) || null;

/** Returns an HTML string for the period flower. */
export function periodArt() {
  if (PERIOD_IMAGE) return `<img src="${PERIOD_IMAGE}" alt="" draggable="false">`;
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="12" cy="6.6" rx="4.3" ry="5" transform="rotate(${a} 12 12)"/>`).join('');
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <g fill="#E5484D" stroke="#fff" stroke-width="2.4">${petals}</g>
    <g fill="#E5484D">${petals}</g>
    <circle cx="12" cy="12" r="3.3" fill="#FFD36B"/>
  </svg>`;
}

/** Returns an HTML string (inline SVG or <img>) for a mood. */
export function moodArt(id) {
  const mood = getMood(id);
  if (!mood) return '';
  if (mood.image) return `<img src="${mood.image}" alt="" draggable="false">`;
  return bubble(mood.color, FACES[id]);
}

// ── Built-in placeholder art ─────────────────────────────────

export const INK = '#4A3428';
export const BLUSH = '#FF8A80';
export const TEAR = '#7CCBFF';
export const S = `fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;

export const eye = (cx, cy) =>
  `<circle cx="${cx}" cy="${cy}" r="4.6" fill="${INK}"/><circle cx="${cx + 1.6}" cy="${cy - 1.7}" r="1.4" fill="#fff"/>`;
export const cheeks = (o = 0.5) =>
  `<ellipse cx="24" cy="61" rx="7" ry="4.5" fill="${BLUSH}" opacity="${o}"/>` +
  `<ellipse cx="76" cy="61" rx="7" ry="4.5" fill="${BLUSH}" opacity="${o}"/>`;
export const sparkle = (x, y, s) =>
  `<path d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z" fill="#fff"/>`;

export function bubble(color, face) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path d="M50 7C74 7 91 24 92 49C93 76 75 94 50 94C25 94 7 77 8 50C9 24 26 7 50 7Z"
      fill="${color}" stroke="rgba(74,52,40,.14)" stroke-width="2"/>
    <ellipse cx="33" cy="24" rx="11" ry="6" transform="rotate(-24 33 24)" fill="#fff" opacity=".45"/>
    ${face}
  </svg>`;
}

const FACES = {
  great:
    `<path d="M29 48q6-9 12 0M59 48q6-9 12 0" ${S}/>` +
    `<path d="M35 58Q50 80 65 58Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M43 66q7-6 14 0q-7 4.5-14 0Z" fill="#FF8080"/>` +
    cheeks(0.6) + sparkle(84, 20, 6) + sparkle(16, 34, 3.5),
  good:
    eye(37, 46) + eye(63, 46) +
    `<path d="M38 59q12 11 24 0" ${S}/>` + cheeks(0.5),
  okay:
    eye(37, 47) + eye(63, 47) +
    `<path d="M41 63h18" ${S}/>` + cheeks(0.25),
  down:
    `<path d="M29 40l10-4M71 40l-10-4" ${S} stroke-width="3.5"/>` +
    eye(37, 50) + eye(63, 50) +
    `<path d="M40 68q10-8 20 0" ${S}/>`,
  awful:
    `<path d="M30 42l10 6-10 6M70 42l-10 6 10 6" ${S}/>` +
    `<path d="M33 57c-3 8-4 16-1 24 2 4 7 3 7-2 0-8-3-15-6-22Z" fill="${TEAR}" opacity=".9"/>` +
    `<path d="M67 57c3 8 4 16 1 24-2 4-7 3-7-2 0-8 3-15 6-22Z" fill="${TEAR}" opacity=".9"/>` +
    `<path d="M41 72q9-12 18 0q-9-4-18 0Z" fill="${INK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
};
