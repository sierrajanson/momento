// Preview backend: no real auth, entries saved in this browser's localStorage.
// Used automatically until you add Firebase keys to js/config.js.
const ENTRIES_KEY = 'mb-preview-entries';
const USER_KEY = 'mb-preview-user';
const EMOTIONS_KEY = 'mb-preview-emotions';
const pad = (n) => String(n).padStart(2, '0');
let listener = null;

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function store(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage blocked: preview just won't persist */ }
}

export function onAuthChange(callback) {
  listener = callback;
  setTimeout(() => callback(load(USER_KEY, null)), 0);
}

export async function signIn(email) {
  const user = { uid: 'preview', email };
  store(USER_KEY, user);
  listener?.(user);
}
export const signUp = signIn;
export async function resetPassword() { /* nothing to send in preview */ }
export async function signOut() {
  store(USER_KEY, null);
  listener?.(null);
}

export async function getMonth(year, month) {
  const prefix = `${year}-${pad(month + 1)}-`;
  const all = load(ENTRIES_KEY, {});
  return Object.fromEntries(Object.entries(all).filter(([date]) => date.startsWith(prefix)));
}
export async function getAll() {
  return load(ENTRIES_KEY, {});
}
export async function getEntry(date) {
  return load(ENTRIES_KEY, {})[date] ?? null;
}
export async function saveEntry(date, entry) {
  const all = load(ENTRIES_KEY, {});
  all[date] = { ...entry };
  store(ENTRIES_KEY, all);
}
export async function deleteEntry(date) {
  const all = load(ENTRIES_KEY, {});
  delete all[date];
  store(ENTRIES_KEY, all);
}

export async function getCustomEmotions() {
  return load(EMOTIONS_KEY, []);
}
export async function saveCustomEmotions(list) {
  store(EMOTIONS_KEY, list);
}
