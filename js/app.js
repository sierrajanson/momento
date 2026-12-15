import { MOODS, getMood, moodArt, periodArt } from './moods.js';
import { EMOTIONS, EMOTION_COLORS, FACE_CHOICES, emotionArt, sanitizeCustom } from './emotions.js';
import { renderInsights, hideTip, ENERGY_LABELS } from './insights.js';
import { renderScenery } from './scenery.js';
import { QUOTES } from './quotes.js';
import * as backend from './backend.js';

/* ───────────────────────── helpers ───────────────────────── */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`; // m is 0-based
const monthKey = (y, m) => `${y}-${pad(m + 1)}`;

function today() {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), str: ymd(t.getFullYear(), t.getMonth(), t.getDate()) };
}

function parseDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return null;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
}

let toastTimer;
function toast(message, kind = 'ok') {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 2800);
}

function setBusy(btn, busy, busyText) {
  if (busy) {
    btn.dataset.label = btn.textContent;
    btn.textContent = busyText;
    btn.disabled = true;
  } else if (btn.dataset.label) {
    btn.textContent = btn.dataset.label;
    btn.disabled = false;
  }
}

/* ───────────────────────── state ───────────────────────── */

const state = {
  user: null,
  authReady: false,
  months: new Map(), // 'YYYY-MM' → { 'YYYY-MM-DD': {mood, note} }
  calToken: 0,
  day: null,         // { date, mood, emotions: Set, original: entry | null, loading }
  customEmotions: [], // user-created emotions: [{ id, label, face, color, hidden }]
  customLoaded: false,
  allEntries: null,  // every saved day, loaded for Insights (null = needs (re)loading)
  insightsRange: 90, // 30 | 90 | null (all time)
  insightsToken: 0,
};

/* ───────────────────────── theme ───────────────────────── */

const THEMES = ['forest', 'city'];

function applyTheme(theme) {
  if (!THEMES.includes(theme)) theme = 'forest';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('mb-theme', theme); } catch { /* ignore */ }
  renderScenery(theme, $('#sky'), $('#scenery'));
  $$('[data-theme-choice]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.themeChoice === theme)));
}
$$('[data-theme-choice]').forEach((b) =>
  b.addEventListener('click', () => applyTheme(b.dataset.themeChoice)));

/* ───────────────────────── views & routing ───────────────────────── */

function show(name) {
  $$('.view').forEach((v) => { v.hidden = v.id !== `view-${name}`; });
  $('#topbar').hidden = !state.user;
  const navName = name === 'day' ? 'calendar' : name;
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === navName));
  document.body.classList.toggle('wide', name === 'insights');
  hideTip();
  window.scrollTo(0, 0);
}

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

function route() {
  if (!state.authReady) return;
  if (!state.user) { show('login'); return; }

  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  const t = today();

  // Leaving a day (back button, nav links, browser back…) saves it automatically.
  if (!(name === 'day' && arg === state.day?.date)) autosaveDay();

  if (name === 'day') {
    if (parseDate(arg) && arg <= t.str) openDay(arg);
    else go('#/calendar');
    return;
  }
  if (name === 'insights') { showInsights(); return; }

  let y = t.y, m = t.m;
  if (name === 'calendar' && /^\d{4}-\d{2}$/.test(arg || '')) {
    const [ay, am] = arg.split('-').map(Number);
    if (am >= 1 && am <= 12 && arg <= monthKey(t.y, t.m)) { y = ay; m = am - 1; }
  }
  showCalendar(y, m);
}
window.addEventListener('hashchange', route);

/* ───────────────────────── auth ───────────────────────── */

let authMode = 'login'; // 'login' | 'signup' | 'reset'

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === 'signup';
  const reset = mode === 'reset';
  $('#loginForm').hidden = reset;
  $('#resetForm').hidden = !reset;
  $('#authLinks').hidden = reset;
  $('#confirmWrap').hidden = !signup;
  $('#confirm').required = signup;
  $('#password').autocomplete = signup ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = signup ? 'Create account' : 'Log in';
  $('#forgotLink').hidden = signup;
  $('#modeToggle').textContent = signup ? 'Already have an account? Log in' : 'New here? Create an account';
  $('#authSubtitle').textContent = reset
    ? 'No worries, it happens to everyone.'
    : signup ? 'Make a cozy little space for your days.' : 'Welcome back! How have you been?';
  $('#authError').textContent = '';
  $('#resetMsg').textContent = '';
  $('#resetMsg').className = 'form-msg';
  if (reset) $('#resetEmail').value = $('#email').value;
}

function friendlyAuthError(err) {
  const code = err?.code || '';
  const messages = {
    'auth/invalid-credential': "That email and password don't match. Try again?",
    'auth/wrong-password': "That email and password don't match. Try again?",
    'auth/user-not-found': "That email and password don't match. Try again?",
    'auth/invalid-email': "That email doesn't look quite right.",
    'auth/missing-password': 'Please enter your password.',
    'auth/email-already-in-use': 'There’s already an account with that email. Try logging in.',
    'auth/weak-password': 'Please pick a password with at least 6 characters.',
    'auth/too-many-requests': 'Too many tries. Take a breather and try again in a bit.',
    'auth/network-request-failed': "Couldn't reach the server. Check your connection.",
    'auth/operation-not-allowed': 'Email/password sign-in isn’t enabled in Firebase yet.',
  };
  console.error(err);
  return messages[code] || 'Something went wrong. Please try again.';
}

let quoteIndex = -1;
function showQuote() {
  let i;
  do { i = Math.floor(Math.random() * QUOTES.length); } while (QUOTES.length > 1 && i === quoteIndex);
  quoteIndex = i;
  $('#quoteText').textContent = QUOTES[i].text;
  $('#quoteAuthor').textContent = `— ${QUOTES[i].author}`;
}
$('#quoteRefresh').addEventListener('click', showQuote);

$('#modeToggle').addEventListener('click', () => setAuthMode(authMode === 'signup' ? 'login' : 'signup'));
$('#forgotLink').addEventListener('click', () => setAuthMode('reset'));
$('#resetBack').addEventListener('click', () => setAuthMode('login'));

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#email').value.trim();
  const password = $('#password').value;
  const errorEl = $('#authError');
  errorEl.textContent = '';

  if (!email || !password) { errorEl.textContent = 'Please fill in your email and password.'; return; }
  if (authMode === 'signup') {
    if (password.length < 6) { errorEl.textContent = 'Please pick a password with at least 6 characters.'; return; }
    if (password !== $('#confirm').value) { errorEl.textContent = "Those passwords don't match."; return; }
  }

  const btn = $('#authSubmit');
  setBusy(btn, true, authMode === 'signup' ? 'Creating…' : 'Logging in…');
  try {
    if (authMode === 'signup') await backend.signUp(email, password);
    else await backend.signIn(email, password);
    $('#password').value = '';
    $('#confirm').value = '';
  } catch (err) {
    errorEl.textContent = friendlyAuthError(err);
  } finally {
    setBusy(btn, false);
  }
});

$('#resetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#resetEmail').value.trim();
  const msg = $('#resetMsg');
  if (!email) { msg.textContent = 'Please enter your email.'; msg.className = 'form-msg error'; return; }
  const btn = $('#resetSubmit');
  setBusy(btn, true, 'Sending…');
  try {
    await backend.resetPassword(email);
    msg.textContent = backend.isPreview
      ? 'Preview mode: no email is sent, but this is where it would happen!'
      : 'If there’s an account for that email, a reset link is on its way. Check your inbox (and spam).';
    msg.className = 'form-msg success';
  } catch (err) {
    msg.textContent = friendlyAuthError(err);
    msg.className = 'form-msg error';
  } finally {
    setBusy(btn, false);
  }
});

$('#logoutBtn').addEventListener('click', async () => {
  autosaveDay();
  await pendingSave;
  await backend.signOut();
  history.replaceState(null, '', location.pathname + location.search);
  setAuthMode('login');
});

backend.onAuthChange((user) => {
  if (state.user?.uid !== user?.uid) {
    state.months.clear();
    state.customEmotions = [];
    state.customLoaded = false;
    state.allEntries = null;
  }
  state.user = user;
  state.authReady = true;
  if (user) loadCustomEmotions().catch(() => {});
  route();
});

/* ───────────────────────── calendar ───────────────────────── */

const grid = $('#calGrid');

$('#prevMonth').addEventListener('click', () => {
  const { y, m } = state.cal;
  const d = new Date(y, m - 1, 1);
  go(`#/calendar/${monthKey(d.getFullYear(), d.getMonth())}`);
});
$('#nextMonth').addEventListener('click', () => {
  const { y, m } = state.cal;
  const d = new Date(y, m + 1, 1);
  go(`#/calendar/${monthKey(d.getFullYear(), d.getMonth())}`);
});
$('#todayBtn').addEventListener('click', () => go('#/calendar'));

async function showCalendar(y, m) {
  state.cal = { y, m };
  show('calendar');
  const t = today();
  const isCurrent = y === t.y && m === t.m;
  $('#monthLabel').textContent = `${MONTHS[m]} ${y}`;
  $('#nextMonth').disabled = isCurrent;
  $('#todayBtn').hidden = isCurrent;

  const key = monthKey(y, m);
  const cached = state.months.get(key);
  renderGrid(y, m, cached || {});
  grid.classList.toggle('loading', !cached);

  const token = ++state.calToken;
  try {
    await pendingSave;
    const entries = await backend.getMonth(y, m);
    state.months.set(key, entries);
    if (token === state.calToken) renderGrid(y, m, entries);
  } catch (err) {
    console.error(err);
    if (token === state.calToken) toast("Couldn't load your bubbles. Check your connection.", 'error');
  } finally {
    if (token === state.calToken) grid.classList.remove('loading');
  }
}

function renderGrid(y, m, entries) {
  const t = today();
  const frag = document.createDocumentFragment();
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  for (let i = 0; i < firstDow; i++) {
    const spacer = document.createElement('div');
    spacer.className = 'day spacer';
    frag.append(spacer);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = ymd(y, m, d);
    const entry = entries[date];
    const mood = entry && getMood(entry.mood);
    const future = date > t.str;

    const cell = document.createElement(future ? 'div' : 'button');
    cell.className = 'day';
    if (date === t.str) cell.classList.add('today');
    if (future) cell.classList.add('future');

    const bubble = document.createElement('span');
    bubble.className = 'bubble';
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = d;

    let label = `${MONTHS[m]} ${d}`;
    if (mood) {
      cell.classList.add('filled');
      bubble.innerHTML = moodArt(mood.id);
      label += `, ${mood.label}`;
    }
    if (entry?.period) {
      const flower = document.createElement('span');
      flower.className = 'flower-badge';
      flower.innerHTML = periodArt();
      bubble.append(flower);
      label += ', period';
    }

    if (!future) {
      cell.type = 'button';
      cell.setAttribute('aria-label', label + (date === t.str ? ' (today)' : ''));
      cell.addEventListener('click', () => go(`#/day/${date}`));
    }
    cell.append(bubble, num);
    frag.append(cell);
  }
  grid.replaceChildren(frag);
}

/* ───────────────────────── day ───────────────────────── */

const picker = $('#moodPicker');
const noteEl = $('#dayNote');
const saveBtn = $('#saveEntry');
const deleteBtn = $('#deleteEntry');
const periodEl = $('#period');
const sleepH = $('#sleepH');
const sleepM = $('#sleepM');
const sickEl = $('#sick');
const drivingH = $('#drivingH');
const drivingM = $('#drivingM');
const spentEl = $('#spent');
const sliders = {
  cardioMinutes: $('#cardio'), strengthMinutes: $('#strength'), walkMinutes: $('#walk'),
  water: $('#water'), caffeineMg: $('#caffeine'),
};

// Every field an entry can have, with its default. This is the shape saved to the database.
const EMPTY_ENTRY = {
  mood: null,
  note: '',
  period: false,
  sleepMinutes: null, // null = not filled in
  // Sliders: null = not set (untouched), so untouched days don't skew Insights.
  cardioMinutes: null,   // 0–60
  strengthMinutes: null, // 0–60
  walkMinutes: null,     // 0–60
  water: null,           // cups, 0–8
  caffeineMg: null,      // 0–400
  sick: false,
  drivingMinutes: null, // null = not filled in
  spent: null,        // dollars, null = not filled in
  energy: null,       // 1–5, null = not filled in
  emotions: [],       // emotion ids (built-in or custom)
};

function normalizeEntry(entry) {
  const out = {};
  for (const key of Object.keys(EMPTY_ENTRY)) {
    const v = entry?.[key] ?? EMPTY_ENTRY[key];
    out[key] = Array.isArray(v) ? [...v] : v;
  }
  return out;
}

// Compares two entry values; arrays are compared ignoring order.
function sameValue(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    const sb = [...b].sort();
    return [...a].sort().every((v, i) => v === sb[i]);
  }
  return a === b;
}

// Reads an hours + minutes pair as total minutes (null if both are empty).
function readDuration(hEl, mEl) {
  if (hEl.value === '' && mEl.value === '') return null;
  const h = Math.max(0, Math.min(24, parseInt(hEl.value, 10) || 0));
  const m = Math.max(0, Math.min(59, parseInt(mEl.value, 10) || 0));
  return Math.min(24 * 60, h * 60 + m);
}

function fillDuration(hEl, mEl, minutes) {
  hEl.value = minutes === null ? '' : Math.floor(minutes / 60);
  mEl.value = minutes === null ? '' : minutes % 60;
}

// Dollar amount rounded to cents (null if empty).
function readSpent() {
  if (spentEl.value === '') return null;
  const v = parseFloat(spentEl.value);
  if (!Number.isFinite(v)) return null;
  return Math.round(Math.max(0, Math.min(100000, v)) * 100) / 100;
}

function readForm() {
  return normalizeEntry({
    mood: state.day?.mood ?? null,
    note: noteEl.value.trim(),
    period: periodEl.checked,
    sleepMinutes: readDuration(sleepH, sleepM),
    ...Object.fromEntries(Object.entries(sliders).map(([key, el]) => [key, readSlider(el)])),
    sick: sickEl.checked,
    drivingMinutes: readDuration(drivingH, drivingM),
    spent: readSpent(),
    emotions: [...(state.day?.emotions ?? [])],
    energy: state.day?.energy ?? null,
  });
}

function fillForm(entry) {
  const e = normalizeEntry(entry);
  setMood(e.mood);
  if (state.day) state.day.emotions = new Set(e.emotions);
  setEnergy(e.energy);
  renderEmotionPicker();
  noteEl.value = e.note;
  periodEl.checked = e.period;
  fillDuration(sleepH, sleepM, e.sleepMinutes);
  sickEl.checked = e.sick;
  fillDuration(drivingH, drivingM, e.drivingMinutes);
  spentEl.value = e.spent === null ? '' : e.spent.toFixed(2);
  for (const [key, el] of Object.entries(sliders)) setSlider(el, e[key]);
}

function readSlider(el) {
  return el.classList.contains('unset') ? null : Number(el.value);
}

function formatSlider(el) {
  const v = Number(el.value);
  if (el.dataset.unit === 'cups') return `${v} / 8 ${v === 1 ? 'cup' : 'cups'}`;
  if (el.dataset.unit === 'mg') return `${v} mg`;
  if (v >= 60) return '1 hr';
  return `${v} min`;
}

// Shows a slider's value; null = "Not set" (dimmed thumb, empty track).
function setSlider(el, value) {
  const unset = value == null;
  // Unset: park the dimmed thumb in the middle, like Energy.
  el.value = unset ? (Number(el.min) + Number(el.max)) / 2 : value;
  el.classList.toggle('unset', unset);
  const pct = unset ? 0 : ((el.value - el.min) / (el.max - el.min)) * 100;
  el.style.setProperty('--pct', `${pct}%`);
  const text = unset ? 'Not set' : formatSlider(el);
  const out = $(`#${el.id}Out`);
  out.textContent = text;
  out.classList.toggle('unset', unset);
  el.setAttribute('aria-valuetext', text);
}
Object.values(sliders).forEach((el) => {
  el.addEventListener('input', () => setSlider(el, Number(el.value)));
  // Tapping the thumb where it already sits fires no input event, so count any press as setting it.
  el.addEventListener('pointerdown', () => setSlider(el, Number(el.value)));
});

$('#periodIcon').innerHTML = periodArt();

MOODS.forEach((mood) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'mood-option';
  b.dataset.mood = mood.id;
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-label', mood.label);
  b.title = mood.label;
  b.innerHTML = `<span class="art">${moodArt(mood.id)}</span>`;
  b.addEventListener('click', () => { setMood(mood.id); updateSaveButton(); });
  picker.append(b);
});

function setMood(id) {
  if (state.day) state.day.mood = id;
  picker.classList.toggle('has-choice', !!id);
  picker.querySelectorAll('.mood-option').forEach((b) => {
    const on = b.dataset.mood === id;
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

/* ───────────────────────── energy ───────────────────────── */

// Energy is optional: until the slider is touched it stays "not set" (null),
// so untouched days don't skew Insights.
const energyEl = $('#energy');

function setEnergy(level) {
  if (state.day) state.day.energy = level;
  energyEl.value = level ?? 3;
  energyEl.classList.toggle('unset', level == null);
  energyEl.style.setProperty('--pct', level == null ? '0%' : `${((level - 1) / 4) * 100}%`);
  const text = level == null ? 'Not set' : `${level} / 5 · ${ENERGY_LABELS[level - 1]}`;
  $('#energyOut').textContent = text;
  $('#energyOut').classList.toggle('unset', level == null);
  energyEl.setAttribute('aria-valuetext', text);
}
energyEl.addEventListener('input', () => setEnergy(Number(energyEl.value)));

/* ───────────────────────── emotions ───────────────────────── */

const emotionPicker = $('#emotionPicker');
const emotionDialog = $('#emotionDialog');
const faceGrid = $('#faceGrid');
const swatchesEl = $('#swatches');
const emotionNameEl = $('#emotionName');
const emotionErrorEl = $('#emotionError');

const allEmotions = () => [...EMOTIONS, ...state.customEmotions];

async function loadCustomEmotions() {
  if (state.customLoaded) return;
  const uid = state.user?.uid;
  try {
    const list = sanitizeCustom(await backend.getCustomEmotions());
    if (state.user?.uid !== uid) return; // signed out / switched meanwhile
    state.customEmotions = list;
    state.customLoaded = true;
    renderEmotionPicker();
  } catch (err) {
    console.error(err);
    toast("Couldn't load your custom emotions.", 'error');
    throw err;
  }
}

function renderEmotionPicker() {
  const selected = state.day?.emotions ?? new Set();
  // Removed custom emotions stay visible on days that already use them, so they can be unticked.
  const list = allEmotions().filter((em) => !em.hidden || selected.has(em.id));
  const frag = document.createDocumentFragment();

  for (const em of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'emotion-option';
    b.dataset.emotion = em.id;
    const on = selected.has(em.id);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `<span class="art">${emotionArt(em)}</span><span class="name"></span>`;
    b.querySelector('.name').textContent = em.label;
    b.addEventListener('click', () => toggleEmotion(em.id, b));
    frag.append(b);
  }

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'emotion-option add';
  add.innerHTML = `<span class="art add-art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></span><span class="name">Add</span>`;
  add.setAttribute('aria-label', 'Add your own emotion');
  add.addEventListener('click', openEmotionDialog);
  frag.append(add);

  emotionPicker.classList.toggle('has-choice', selected.size > 0);
  emotionPicker.replaceChildren(frag);
}

function toggleEmotion(id, btn) {
  const set = state.day?.emotions;
  if (!set) return;
  if (set.has(id)) set.delete(id); else set.add(id);
  const on = set.has(id);
  btn.classList.toggle('selected', on);
  btn.setAttribute('aria-pressed', String(on));
  emotionPicker.classList.toggle('has-choice', set.size > 0);
}

const draft = { face: FACE_CHOICES[0], color: EMOTION_COLORS[0].value };

function renderFaceGrid() {
  const frag = document.createDocumentFragment();
  for (const face of FACE_CHOICES) {
    const label = document.createElement('label');
    label.className = 'face-choice';
    label.innerHTML = `<input type="radio" name="emotionFace" value="${face}"><span class="art">${emotionArt({ face, color: draft.color })}</span>`;
    const input = label.querySelector('input');
    input.checked = face === draft.face;
    input.setAttribute('aria-label', `${face} face`);
    input.addEventListener('change', () => { draft.face = face; });
    frag.append(label);
  }
  faceGrid.replaceChildren(frag);
}

function renderSwatches() {
  const frag = document.createDocumentFragment();
  for (const { value, name } of EMOTION_COLORS) {
    const label = document.createElement('label');
    label.className = 'swatch';
    label.title = name;
    label.style.setProperty('--swatch', value);
    label.innerHTML = `<input type="radio" name="emotionColor" value="${value}"><span></span>`;
    const input = label.querySelector('input');
    input.checked = value === draft.color;
    input.setAttribute('aria-label', name);
    input.addEventListener('change', () => {
      draft.color = value;
      faceGrid.querySelectorAll('.face-choice').forEach((l) => {
        l.querySelector('.art').innerHTML = emotionArt({ face: l.querySelector('input').value, color: value });
      });
    });
    frag.append(label);
  }
  swatchesEl.replaceChildren(frag);
}

function renderCustomList() {
  const visible = state.customEmotions.filter((em) => !em.hidden);
  $('#customManage').hidden = visible.length === 0;
  const frag = document.createDocumentFragment();
  for (const em of visible) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="art">${emotionArt(em)}</span><span class="name"></span>
      <button type="button" class="text-btn danger">Remove</button>`;
    li.querySelector('.name').textContent = em.label;
    const btn = li.querySelector('button');
    btn.setAttribute('aria-label', `Remove ${em.label}`);
    btn.addEventListener('click', () => removeCustomEmotion(em.id));
    frag.append(li);
  }
  $('#customList').replaceChildren(frag);
}

async function openEmotionDialog() {
  try { await loadCustomEmotions(); } catch { return; } // don't risk overwriting a list we couldn't read
  draft.face = FACE_CHOICES[0];
  draft.color = EMOTION_COLORS[Math.floor(Math.random() * EMOTION_COLORS.length)].value;
  emotionNameEl.value = '';
  emotionErrorEl.textContent = '';
  renderFaceGrid();
  renderSwatches();
  renderCustomList();
  emotionDialog.showModal();
  emotionNameEl.focus();
}

async function saveCustomList(next) {
  await backend.saveCustomEmotions(next);
  state.customEmotions = next;
  renderEmotionPicker();
  renderCustomList();
}

$('#emotionForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = emotionNameEl.value.trim().replace(/\s+/g, ' ');
  if (!name) { emotionErrorEl.textContent = 'Give your emotion a name.'; emotionNameEl.focus(); return; }

  const existing = allEmotions().find((em) => em.label.toLowerCase() === name.toLowerCase());
  if (existing && !existing.hidden) { emotionErrorEl.textContent = `You already have "${existing.label}".`; return; }

  const btn = $('#emotionAdd');
  setBusy(btn, true, 'Adding…');
  try {
    let next, id;
    if (existing) { // bring back a removed custom emotion with the new look
      id = existing.id;
      next = state.customEmotions.map((em) => em.id === id
        ? { ...em, label: name, face: draft.face, color: draft.color, hidden: false } : em);
    } else {
      id = `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      next = [...state.customEmotions, { id, label: name, face: draft.face, color: draft.color, hidden: false }];
    }
    await saveCustomList(next);
    if (state.day && !state.day.loading) {
      state.day.emotions.add(id); // tick it for the day you're on
      renderEmotionPicker();
    }
    emotionDialog.close();
    toast(`Added "${name}"`);
  } catch (err) {
    console.error(err);
    emotionErrorEl.textContent = "Couldn't save that. Please try again.";
  } finally {
    setBusy(btn, false);
  }
});

async function removeCustomEmotion(id) {
  const em = state.customEmotions.find((x) => x.id === id);
  if (!em || !confirm(`Remove "${em.label}"? Days you've already tagged with it will keep it.`)) return;
  try {
    await saveCustomList(state.customEmotions.map((x) => (x.id === id ? { ...x, hidden: true } : x)));
  } catch (err) {
    console.error(err);
    toast("Couldn't remove that. Please try again.", 'error');
  }
}

$('#emotionCancel').addEventListener('click', () => emotionDialog.close());
// Click on the dimmed backdrop closes the dialog.
emotionDialog.addEventListener('click', (e) => { if (e.target === emotionDialog) emotionDialog.close(); });

function updateSaveButton() {
  saveBtn.disabled = !state.day || state.day.loading;
}

function isDirty() {
  const d = state.day;
  if (!d || d.loading) return false;
  const now = readForm();
  const before = normalizeEntry(d.original);
  return Object.keys(EMPTY_ENTRY).some((k) => !sameValue(now[k], before[k]));
}

async function openDay(date) {
  const dt = parseDate(date);
  const isToday = date === today().str;
  show('day');
  $('#dayWeekday').textContent = isToday ? 'Today' : WEEKDAYS[dt.getDay()];
  $('#dayTitle').textContent = `${MONTHS[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
  $('#noteLabel').textContent = isToday ? 'What happened today?' : 'What happened that day?';

  state.day = { date, mood: null, energy: null, emotions: new Set(), original: null, loading: true };
  fillForm(null);
  deleteBtn.hidden = true;
  updateSaveButton();
  $('#dayCard').classList.add('loading');

  try {
    await pendingSave;
    const cachedMonth = state.months.get(monthKey(dt.getFullYear(), dt.getMonth()));
    const entry = cachedMonth ? (cachedMonth[date] ?? null) : await backend.getEntry(date);
    if (state.day?.date !== date) return; // user navigated away
    if (entry) {
      state.day.original = normalizeEntry(entry);
      fillForm(entry);
      deleteBtn.hidden = false;
    }
  } catch (err) {
    console.error(err);
    toast("Couldn't load this day. Check your connection.", 'error');
  } finally {
    if (state.day?.date === date) {
      state.day.loading = false;
      $('#dayCard').classList.remove('loading');
      updateSaveButton();
    }
  }
}

function backToCalendar(date = state.day?.date) {
  go(date ? `#/calendar/${date.slice(0, 7)}` : '#/calendar');
}

$('#dayBack').addEventListener('click', () => backToCalendar());

// The last background save, so views that re-fetch can wait for it to land first.
let pendingSave = Promise.resolve();

// Writes an entry and updates the local caches.
async function persistEntry(date, entry) {
  await backend.saveEntry(date, entry);
  const key = date.slice(0, 7);
  const month = state.months.get(key) || {};
  month[date] = entry;
  state.months.set(key, month);
  if (state.allEntries) state.allEntries[date] = entry;
}

// Called when leaving the day view: quietly saves any changes (with or without a mood).
function autosaveDay() {
  const d = state.day;
  if (!d || d.loading || $('#view-day').hidden || !isDirty()) return;
  const entry = readForm();
  d.original = { ...entry }; // don't save the same changes twice
  pendingSave = persistEntry(d.date, entry).then(
    () => toast('Saved! ✿'),
    (err) => {
      console.error(err);
      d.original = null;
      toast("Couldn't save your day. Please try again.", 'error');
    },
  );
}

async function save() {
  const d = state.day;
  if (!d || d.loading) return;
  const entry = readForm();
  setBusy(saveBtn, true, 'Saving…');
  try {
    await persistEntry(d.date, entry);
    d.original = { ...entry };
    toast('Saved! ✿');
    backToCalendar();
  } catch (err) {
    console.error(err);
    toast("Couldn't save. Please try again.", 'error');
  } finally {
    setBusy(saveBtn, false);
    updateSaveButton();
  }
}

saveBtn.addEventListener('click', save);
noteEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
});

deleteBtn.addEventListener('click', async () => {
  const d = state.day;
  if (!d || !confirm('Delete everything saved for this day?')) return;
  setBusy(deleteBtn, true, 'Deleting…');
  try {
    await backend.deleteEntry(d.date);
    const month = state.months.get(d.date.slice(0, 7));
    if (month) delete month[d.date];
    if (state.allEntries) delete state.allEntries[d.date];
    state.day = null; // nothing left to auto-save
    toast('Deleted.');
    backToCalendar(d.date);
  } catch (err) {
    console.error(err);
    toast("Couldn't delete. Please try again.", 'error');
  } finally {
    setBusy(deleteBtn, false);
  }
});

/* ───────────────────────── insights ───────────────────────── */

const insightsBody = $('#insightsBody');

function drawInsights() {
  renderInsights(insightsBody, {
    entries: state.allEntries,
    custom: state.customEmotions,
    rangeDays: state.insightsRange,
    today: today().str,
  });
}

async function showInsights() {
  show('insights');
  $$('#rangeSwitch button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.range === String(state.insightsRange ?? 'all'))));
  if (state.allEntries) { drawInsights(); return; }

  insightsBody.innerHTML = '<div class="loading-view"><div class="loading-bubble"></div></div>';
  const token = ++state.insightsToken;
  try {
    await pendingSave;
    const [entries] = await Promise.all([backend.getAll(),loadCustomEmotions().catch(() => {})]);
    if (token !== state.insightsToken) return;
    state.allEntries = entries;
    if (!$('#view-insights').hidden) drawInsights();
  } catch (err) {
    console.error(err);
    if (token === state.insightsToken) {
      insightsBody.innerHTML = '';
      toast("Couldn't load your insights. Check your connection.", 'error');
    }
  }
}

$$('#rangeSwitch button').forEach((b) => b.addEventListener('click', () => {
  state.insightsRange = b.dataset.range === 'all' ? null : Number(b.dataset.range);
  showInsights();
}));

// Redraw the line chart when the window is resized.
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!$('#view-insights').hidden) $('#lineChart')?._redraw?.();
  }, 150);
});

/* ───────────────────────── init ───────────────────────── */

const decoRow = MOODS.map((md, i) =>
  `<span class="hero-bubble" style="animation-delay:${i * 0.18}s">${moodArt(md.id)}</span>`).join('');
$('#authHero').innerHTML = decoRow;

if (backend.isPreview) {
  $('#previewNotice').hidden = false;
  $('#previewBadge').hidden = false;
}

applyTheme(document.documentElement.dataset.theme);
showQuote();
setAuthMode('login');
