// Picks the real Firebase backend once keys are filled in,
// otherwise a localStorage "preview" backend so you can try the UI.
import { firebaseConfig } from './config.js';

export const isPreview =
  !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('YOUR_');

const impl = isPreview
  ? await import('./backend-local.js')
  : await import('./backend-firebase.js');

export const {
  onAuthChange, // (callback(user|null)) => void
  signIn,       // (email, password) => Promise
  signUp,       // (email, password) => Promise
  resetPassword,// (email) => Promise
  signOut,      // () => Promise
  getMonth,     // (year, monthIndex0) => Promise<{ 'YYYY-MM-DD': entry }>
  getEntry,     // (dateStr) => Promise<entry | null>
  getAll,       // () => Promise<{ 'YYYY-MM-DD': entry }>  (every saved day, for Insights)
  saveEntry,    // (dateStr, entry) => Promise   (entry shape: see EMPTY_ENTRY in app.js)
  deleteEntry,  // (dateStr) => Promise
  getCustomEmotions,  // () => Promise<[{ id, label, face, color, hidden }]>
  saveCustomEmotions, // (list) => Promise
} = impl;
