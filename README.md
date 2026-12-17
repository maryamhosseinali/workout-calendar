# Workout Calendar

An offline-first web app for planning A/B/C workout days and logging workouts, calories and weight.
Plain HTML, CSS and JavaScript with no build step.

**Privacy:** all data is stored in your browser's `localStorage` on your own device. Nothing is sent to
any server, and this repository contains no personal data. Use **Backup now** in the app to save a copy.

## Install on iPhone
1. Open the GitHub Pages link in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open it once while online; after that it works fully offline.

## Releasing an update
Bump `VERSION` in `sw.js` (and `APP_VERSION` in `app.js`), then push. Open apps will show
"Update available – tap to reload".
