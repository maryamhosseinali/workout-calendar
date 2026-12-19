# Workout Calendar

An offline-first web app for planning A/B/C workout days and logging workouts, calories and weight.
Plain HTML, CSS and JavaScript with no build step.

**Privacy:** all data is stored in your browser's `localStorage` on your own device. Nothing is sent to
any server, and this repository contains no personal data. Use **Backup now** in the app to save a copy.

## Features
- Month calendar with A/B/C plan days, workout and calorie dots
- Tap-to-check exercise list with progress and a little celebration when you finish
- Quick-add calories, weight stepper, mood and notes per day
- **Programs**: a set of A/B/C workouts + weekly schedule for a date range (default 1 month).
  Extend by a week or month, or start a new program – old ones are kept, and logged days keep what you did.
- **Body check-ins** weekly, every 2 weeks or monthly: weight, waist, hips, chest, upper arm, thigh (cm)
  and body-fat %, with change since last/start, trend lines, waist-to-hip and waist-to-height ratios
- Weight goal progress, weekly target, backup/restore to a file (all under the ⚙️ gear)
- 4 themes, each with light and dark: 🌌 Aurora (default), 🌅 Sunset, 🍵 Milk tea, 🌊 Classic teal (⚙️ → Theme)

## Install on iPhone
1. Open the GitHub Pages link in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open it once while online; after that it works fully offline.

## Releasing an update
Bump `VERSION` in `sw.js` (and `APP_VERSION` in `app.js`), then push. Open apps will show
"Update available – tap to reload".
