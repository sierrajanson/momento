# Your mood art goes here

1. Save one square image per mood (PNG with transparency, SVG, or WebP), around 256×256 or larger, e.g.:
   `great.png`, `good.png`, `okay.png`, `down.png`, `awful.png`
2. Open `js/moods.js` and set `image` for each mood:
   ```js
   { id: 'great', label: 'Amazing', color: '#FFA15C', image: 'assets/moods/great.png' },
   ```
3. Refresh. Your art now shows in the calendar, the day picker, and everywhere else.
