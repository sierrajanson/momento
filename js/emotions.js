// ─────────────────────────────────────────────────────────────
//  💭  EMOTIONS: the "What did you feel?" tags on the day page
// ─────────────────────────────────────────────────────────────
//  Built-in emotions are listed in EMOTIONS below. Users can add their
//  own from the app; those are saved per user and use one of the FACES
//  plus one of the EMOTION_COLORS.
//
//  The `id`s are what's saved on each day, so keep them the same if
//  you rename a label.
// ─────────────────────────────────────────────────────────────

import { bubble, INK, TEAR, S, eye, cheeks, sparkle } from './moods.js';

export const EMOTIONS = [
  { id: 'happy',     label: 'Happy',     face: 'happy',     color: '#FFD36B' },
  { id: 'stressed',  label: 'Stressed',  face: 'stressed',  color: '#F6B48F' },
  { id: 'motivated', label: 'Motivated', face: 'motivated', color: '#A9D49B' },
  { id: 'depressed', label: 'Depressed', face: 'depressed', color: '#A7B4C8' },
  { id: 'angry',     label: 'Angry',     face: 'angry',     color: '#F4877F' },
  { id: 'anxious',   label: 'Anxious',   face: 'anxious',   color: '#C9B6E4' },
  { id: 'excited',   label: 'Excited',   face: 'excited',   color: '#FFA15C' },
  { id: 'sad',       label: 'Sad',       face: 'sad',       color: '#93C6EA' },
];

// Colors offered when creating your own emotion.
export const EMOTION_COLORS = [
  { value: '#FFD36B', name: 'Sunshine' },
  { value: '#FFA15C', name: 'Tangerine' },
  { value: '#F4877F', name: 'Coral' },
  { value: '#FFB8CB', name: 'Pink' },
  { value: '#C9B6E4', name: 'Lavender' },
  { value: '#93C6EA', name: 'Sky' },
  { value: '#B5E3D8', name: 'Mint' },
  { value: '#A9D49B', name: 'Leaf' },
  { value: '#E8CFA8', name: 'Sand' },
  { value: '#A7B4C8', name: 'Slate' },
];

const DEFAULT_COLOR = '#FFD36B';
const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

/** Returns an HTML string (inline SVG) for an emotion { face, color }. */
export function emotionArt(emotion) {
  const face = FACES[emotion?.face] ?? FACES.happy;
  return bubble(isColor(emotion?.color) ? emotion.color : DEFAULT_COLOR, face);
}

/** Cleans up a custom-emotion list loaded from storage. */
export function sanitizeCustom(list) {
  if (!Array.isArray(list)) return [];
  const builtIn = new Set(EMOTIONS.map((e) => e.id));
  return list
    .filter((e) => e && typeof e.id === 'string' && typeof e.label === 'string' && !builtIn.has(e.id))
    .map((e) => ({
      id: e.id.slice(0, 40),
      label: e.label.slice(0, 24),
      face: FACES[e.face] ? e.face : 'happy',
      color: isColor(e.color) ? e.color : DEFAULT_COLOR,
      hidden: !!e.hidden,
    }));
}

// ── Faces (drawn on the same 100×100 bubble as the moods) ────

const sweat = `<path d="M81 27c-4 6-6 9.5-6 12.5a6 6 0 0 0 12 0c0-3-2-6.5-6-12.5Z" fill="${TEAR}" stroke="#fff" stroke-width="1.5"/>`;

function star(cx, cy, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${INK}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
}

const heart = (cx, cy, s) =>
  `<path d="M${cx} ${cy + s}C${cx - s * 1.7} ${cy} ${cx - s} ${cy - s * 1.4} ${cx} ${cy - s * 0.5}` +
  `C${cx + s} ${cy - s * 1.4} ${cx + s * 1.7} ${cy} ${cx} ${cy + s}Z" fill="#E5484D"/>`;

const wideEye = (cx, cy) =>
  `<circle cx="${cx}" cy="${cy}" r="7" fill="#fff" stroke="${INK}" stroke-width="3"/>` +
  `<circle cx="${cx}" cy="${cy + 1}" r="3.4" fill="${INK}"/>`;

export const FACES = {
  // ─ built-in emotions ─
  happy:
    `<path d="M30 48q7-9 14 0M56 48q7-9 14 0" ${S}/>` +
    `<path d="M37 59q13 14 26 0" ${S}/>` + cheeks(0.6),
  stressed:
    `<path d="M29 38l11 4M71 38l-11 4" ${S} stroke-width="3.5"/>` +
    eye(37, 49) + eye(63, 49) +
    `<rect x="35" y="61" width="30" height="12" rx="5" fill="#fff" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M35 67h30M43 61v12M50 61v12M57 61v12" stroke="${INK}" stroke-width="2.2"/>` + sweat,
  motivated:
    `<path d="M29 39l11 3M71 39l-11 3" ${S} stroke-width="3.5"/>` +
    eye(37, 49) + eye(63, 49) +
    `<path d="M37 61q14 10 26-2" ${S}/>` + cheeks(0.45) + sparkle(84, 21, 6) + sparkle(17, 30, 3.5),
  depressed:
    `<path d="M30 49a7 7 0 0 0 14 0ZM56 49a7 7 0 0 0 14 0Z" fill="${INK}"/>` +
    `<path d="M28 49h18M54 49h18" ${S} stroke-width="3.5"/>` +
    `<path d="M41 70q9-5 18 0" ${S}/>`,
  angry:
    `<path d="M27 37l13 7M73 37l-13 7" ${S}/>` +
    eye(37, 51) + eye(63, 51) +
    `<path d="M38 71q12-10 24 0" ${S}/>` +
    `<path d="M75 17v6h-6M83 17v6h6M75 31v-6h-6M83 31v-6h6" fill="none" stroke="#C2333B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  anxious:
    `<path d="M28 39l11-5M72 39l-11-5" ${S} stroke-width="3.5"/>` +
    wideEye(37, 50) + wideEye(63, 50) +
    `<path d="M36 68q3.5-4 7 0t7 0t7 0t7 0" ${S} stroke-width="3.5"/>` + sweat,
  excited:
    star(37, 46, 9) + star(63, 46, 9) +
    `<path d="M34 59h32q-2 19-16 19t-16-19Z" fill="${INK}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M42 72q8-6 16 0q-8 5-16 0Z" fill="#FF8080"/>` +
    cheeks(0.6) + sparkle(84, 20, 6) + sparkle(15, 32, 4),
  sad:
    eye(37, 48) + eye(63, 48) +
    `<path d="M40 68q10-8 20 0" ${S}/>` +
    `<path d="M64 55c-3 6-5 9-5 12a5 5 0 0 0 10 0c0-3-2-6-5-12Z" fill="${TEAR}" opacity=".95"/>`,

  // ─ extra faces for custom emotions ─
  calm:
    `<path d="M30 47q7 6 14 0M56 47q7 6 14 0" ${S}/>` +
    `<path d="M43 61q7 5 14 0" ${S}/>` + cheeks(0.45),
  loved:
    heart(37, 47, 8) + heart(63, 47, 8) +
    `<path d="M38 60q12 11 24 0" ${S}/>` + cheeks(0.55),
  tired:
    `<path d="M30 49q7 3 14 0M56 49q7 3 14 0" ${S}/>` +
    `<ellipse cx="50" cy="67" rx="5" ry="6" fill="${INK}"/>` +
    `<path d="M70 17h8l-8 9h8M81 9h5l-5 6h5" ${S} stroke-width="3"/>`,
  surprised:
    `<path d="M30 33q7-5 14 0M56 33q7-5 14 0" ${S} stroke-width="3.5"/>` +
    eye(37, 45) + eye(63, 45) +
    `<ellipse cx="50" cy="66" rx="7" ry="9" fill="${INK}"/>`,
  confused:
    `<path d="M30 38h13M56 35q7-6 14-1" ${S} stroke-width="3.5"/>` +
    eye(37, 48) + eye(63, 48) +
    `<path d="M37 65q6-5 12 0t12 0" ${S}/>`,
  silly:
    `<path d="M30 48q7-8 14 0" ${S}/>` + eye(63, 46) +
    `<path d="M37 59q13 10 26 0" ${S}/>` +
    `<path d="M50 64h11v6a5.5 5.5 0 0 1-11 0Z" fill="#FF8080" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` + cheeks(0.5),
  cool:
    `<path d="M25 41h50" ${S}/>` +
    `<path d="M27 41h19v4a9.5 9.5 0 0 1-19 0ZM54 41h19v4a9.5 9.5 0 0 1-19 0Z" fill="${INK}"/>` +
    `<path d="M31 44l5-3M58 44l5-3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>` +
    `<path d="M41 64q10 6 19-3" ${S}/>`,
  sick:
    `<path d="M30 44l12 4M70 44l-12 4" ${S}/>` +
    `<path d="M36 66q3.5-4 7 0t7 0t7 0t7 0" ${S} stroke-width="3.5"/>` +
    `<ellipse cx="24" cy="58" rx="7" ry="4.5" fill="#7FBF6A" opacity=".55"/>` +
    `<ellipse cx="76" cy="58" rx="7" ry="4.5" fill="#7FBF6A" opacity=".55"/>`,
};

// Order of faces in the "pick an emoticon" grid.
export const FACE_CHOICES = Object.keys(FACES);
