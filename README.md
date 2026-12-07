# Momento 🫧

A cozy, lightweight mood & day tracker. Pick a bubble for each day, check in on sleep, movement, water and your cycle, jot down what happened, and watch your month fill up.

- Plain HTML/CSS/JS, no build step, so it works on GitHub Pages as-is
- Firebase Authentication (email + password, sign up, forgot password)
- Cloud Firestore storage (each user can only see their own entries)
- Two themes: **Forest** 🌲 and **City at night** 🌙
- A random quote on the login screen

## Try it locally (preview mode)

ES modules don't load from `file://`, so serve the folder:

```bash
cd mood-tracker
python -m http.server 8000
# open http://localhost:8000
```

Until Firebase keys are added, the app runs in **preview mode**: any email/password logs you in, and entries are saved only in your browser.

## Set up Firebase (free Spark plan)

1. Go to <https://console.firebase.google.com> → **Add project** (Google Analytics is optional).
2. **Add a web app** (the `</>` icon). Copy the `firebaseConfig` values into **[`js/config.js`](js/config.js)**.
3. **Build → Authentication → Get started → Sign-in method** → enable **Email/Password**.
4. **Build → Firestore Database → Create database** (production mode, any region).
   Then open the **Rules** tab, paste in the contents of [`firestore.rules`](firestore.rules), and click **Publish**.
5. **Authentication → Settings → Authorized domains** → add `YOUR-USERNAME.github.io`
   (`localhost` is already there for local testing).
6. *(Optional)* **Authentication → Templates → Password reset** lets you customize the reset email.

> The Firebase web config isn't secret. It's sent to every visitor's browser anyway. Your data is protected by the Firestore rules, which only let a signed-in user read and write `users/{their uid}/entries`.

## Deploy to GitHub Pages

```bash
git init
git add .
git commit -m "Momento"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/mood-tracker.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
Your site will be at `https://YOUR-USERNAME.github.io/mood-tracker/`.

## Customizing

| What | Where |
|---|---|
| Firebase keys | [`js/config.js`](js/config.js) |
| Mood names, colors, your own art (incl. period flower) | [`js/moods.js`](js/moods.js) + [`assets/moods/`](assets/moods/) |
| Built-in emotions, emoticon faces & colors | [`js/emotions.js`](js/emotions.js) |
| Login quotes | [`js/quotes.js`](js/quotes.js) |
| Theme colors | Top of [`css/style.css`](css/style.css) (`:root[data-theme="forest"]` / `"city"`) |
| Background scenery | [`js/scenery.js`](js/scenery.js) |
| Insights charts | [`js/insights.js`](js/insights.js) (chart colors: `--viz-*` at the top of [`css/style.css`](css/style.css)) |

## Data model

```
users/{uid}/entries/{YYYY-MM-DD}
  date:            "2026-11-26"
  mood:            "great" | "good" | "okay" | "down" | "awful"
  note:            string (≤ 5000 chars)
  period:          boolean
  sleepMinutes:    number (0–1440) | null if not filled in
  cardioMinutes:   number (0–60)
  strengthMinutes: number (0–60)
  water:           number of cups (0–8)
  energy:          1–5 (Drained → Energized) | null if not filled in
  emotions:        array of emotion ids, e.g. ["happy", "stressed", "c-lq2x9a1b"]
  updatedAt:       server timestamp

users/{uid}/settings/emotions
  list:            [{ id, label, face, color, hidden }]   (emotions the user created)
  updatedAt:       server timestamp
```

Removing a custom emotion only sets `hidden: true`, so past days keep their label.

If you add a new field, add it to `EMPTY_ENTRY` in `js/app.js` **and** to `firestore.rules`.
