// Firebase Auth + Cloud Firestore backend.
// Data layout:  users/{uid}/entries/{YYYY-MM-DD}  →  { date, mood, note, ..., updatedAt }
//               users/{uid}/settings/emotions      →  { list: [custom emotions], updatedAt }
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteDoc,
  query, where, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const pad = (n) => String(n).padStart(2, '0');

function entries() {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  return collection(db, 'users', user.uid, 'entries');
}

// Strip bookkeeping fields; the app fills in defaults for anything missing.
const toEntry = ({ date, updatedAt, ...entry }) => entry;

export function onAuthChange(callback) {
  onAuthStateChanged(auth, (u) => callback(u ? { uid: u.uid, email: u.email } : null));
}

export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const signUp = (email, password) => createUserWithEmailAndPassword(auth, email, password);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const signOut = () => fbSignOut(auth);

export async function getMonth(year, month) {
  const prefix = `${year}-${pad(month + 1)}`;
  const q = query(entries(), where('date', '>=', `${prefix}-01`), where('date', '<=', `${prefix}-31`));
  const snap = await getDocs(q);
  const out = {};
  snap.forEach((d) => { out[d.id] = toEntry(d.data()); });
  return out;
}

export async function getAll() {
  const snap = await getDocs(entries());
  const out = {};
  snap.forEach((d) => { out[d.id] = toEntry(d.data()); });
  return out;
}

export async function getEntry(date) {
  const snap = await getDoc(doc(entries(), date));
  return snap.exists() ? toEntry(snap.data()) : null;
}

export async function saveEntry(date, entry) {
  await setDoc(doc(entries(), date), { ...entry, date, updatedAt: serverTimestamp() });
}

export async function deleteEntry(date) {
  await deleteDoc(doc(entries(), date));
}

function settingsDoc(name) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  return doc(db, 'users', user.uid, 'settings', name);
}

export async function getCustomEmotions() {
  const snap = await getDoc(settingsDoc('emotions'));
  return snap.exists() ? (snap.data().list ?? []) : [];
}

export async function saveCustomEmotions(list) {
  await setDoc(settingsDoc('emotions'), { list, updatedAt: serverTimestamp() });
}
