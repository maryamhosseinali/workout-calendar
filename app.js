/* Workout Calendar – offline-first, data stays in this browser's localStorage. */
(function () {
  'use strict';

  const APP_VERSION = 'v1.5.0'; // keep in step with VERSION in sw.js
  const KEY = 'workoutCalendarV1';
  const WORKOUT_TYPES = ['A', 'B', 'C', 'custom'];
  const TYPE_META = {
    A: { emoji: '🦵', label: 'Day A' },
    B: { emoji: '🏋️', label: 'Day B' },
    C: { emoji: '💪', label: 'Day C' },
    custom: { emoji: '✨', label: 'Custom', sub: 'Something else' },
    rest: { emoji: '😴', label: 'Rest', sub: 'Recharge day' }
  };
  const MOODS = [['😫', 'Tough'], ['😕', 'Meh'], ['🙂', 'OK'], ['😄', 'Good'], ['🤩', 'Amazing']];
  const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
  const MEASURES = [ // [key, label, unit, where to measure]
    ['weight', 'Weight', 'kg', 'Morning, before breakfast'],
    ['waist', 'Waist', 'cm', 'At belly-button level, relaxed'],
    ['hips', 'Hips', 'cm', 'Widest part of your bottom'],
    ['chest', 'Chest', 'cm', 'Fullest part, arms down'],
    ['arm', 'Upper arm', 'cm', 'Halfway shoulder to elbow, relaxed'],
    ['thigh', 'Thigh', 'cm', 'Widest part, same leg each time'],
    ['bodyFat', 'Body fat', '%', 'From a smart scale, if you have one']
  ];
  const LOWER_IS_BETTER = ['weight', 'waist', 'hips', 'bodyFat'];
  const EVERY = { weekly: 'every week', biweekly: 'every 2 weeks', monthly: 'every month' };
  const THEMES = { // name, header colours (for the swatch + status bar), confetti
    aurora: { name: '🌌 Aurora', sw: 'linear-gradient(135deg, #1E1B4B, #4C1D95 48%, #9D174D)', dots: ['#34F5C5', '#38BDF8', '#F472B6'], bar: ['#1E1B4B', '#0A0918'],
      confetti: ['#34F5C5', '#38BDF8', '#F472B6', '#A78BFA', '#FB923C', '#FACC15', '#7C3AED'] },
    sunset: { name: '🌅 Sunset', sw: 'linear-gradient(135deg, #C2410C, #E11D48 50%, #7E22CE)', dots: ['#FDE047', '#FB923C', '#C084FC'], bar: ['#C2410C', '#140A12'],
      confetti: ['#FDE047', '#FB923C', '#F43F5E', '#DB2777', '#C084FC', '#7E22CE'] },
    milktea: { name: '🍵 Milk tea', sw: 'linear-gradient(140deg, #4E2E19, #6B4226 55%, #8A5A36)', dots: ['#FBF3E2', '#9DBA88', '#E39A63'], bar: ['#6B4226', '#1F140D'],
      confetti: ['#6B4226', '#8A5A36', '#D9A877', '#FBF3E2', '#A9501C', '#56744A', '#9DBA88'] },
    teal: { name: '🌊 Classic teal', sw: 'linear-gradient(140deg, #0F766E, #0D9488 55%, #14B8A6)', dots: ['#CCFBF1', '#FB923C', '#FFFFFF'], bar: ['#0F766E', '#0B1211'],
      confetti: ['#0F766E', '#14B8A6', '#EA580C', '#FB923C', '#7C3AED', '#2563EB', '#FACC15'] }
  };

  /* ---------- Default program (generic: no personal numbers here) ---------- */
  function ex(name, desc, sets, reps) { return { name, desc, sets, reps, kg: null }; }
  function defaultPlans() {
    return {
      A: [
        ex("Dumbbell Goblet Squat", "Hold 1 dumbbell at your chest · Easier start: sit-to-stand from bench", 3, "10"),
        ex("Chest Press", "Hoist chest / shoulder press machine — sit & push handles forward", 3, "10"),
        ex("Shoulder Press", "Same Hoist machine, set to shoulder press", 2, "10"),
        ex("Leg Press", "Hoist H4400 — sit & push platform with feet", 3, "10"),
        ex("Dumbbell Hip Thrust", "Glutes · Upper back against the adjustable bench, 1 dumbbell across your hips · push through heels, squeeze glutes at the top, chin tucked", 3, "10"),
        ex("Pec Fly", "Hoist pec fly / rear delt machine — fly setting", 2, "12"),
        ex("Knee Raises", "Captain's chair — back on pad, lift knees", 2, "10"),
        ex("Dead Bug", "Core · Lie on your back, arms up, knees bent · slowly lower opposite arm + leg, keep your low back pressed into the floor", 2, "8 each side")
      ],
      B: [
        ex("Dumbbell Romanian Deadlift", "Dumbbells in your hands, push hips back, flat back", 3, "10"),
        ex("Assisted Pull-Ups", "Pull-up / dip tower — feet on step platform to help you up · your lat pulldown swap", 3, "8"),
        ex("One-Arm Dumbbell Row", "Knee + hand on bench, pull dumbbell to your hip", 3, "10 each side"),
        ex("Leg Curl", "Hoist H4400 leg pads — curl pads toward you", 3, "12"),
        ex("Step-Ups", "Glutes · Step platform or low bench · whole foot on the step, push through your heel and stand tall · add dumbbells when bodyweight feels easy", 2, "8 each leg"),
        ex("Preacher Curl", "White preacher curl machine — pin-loaded", 2, "12"),
        ex("Back Extension", "Hyperextension bench — hinge at hips, come up to straight", 2, "12"),
        ex("Stability Ball Crunch", "Core · Stability ball under your low back, feet flat on floor · curl ribs toward hips, small slow movement", 2, "12")
      ],
      C: [
        ex("Leg Press", "Hoist H4400 — sit & push platform with feet", 3, "12"),
        ex("Seated Cable Row", "Hoist H4400 cable pulley — sit, pull handle to stomach", 3, "10"),
        ex("Dumbbell Floor Press", "Lie on floor, press dumbbells up — elbows stop at floor", 2, "10"),
        ex("Rear Delt Fly", "Hoist pec fly / rear delt machine — rear delt setting", 2, "12"),
        ex("Leg Extension", "Hoist H4400 leg pads — straighten knees", 2, "12"),
        ex("Dumbbell Sumo Squat", "Glutes · Wide stance, toes slightly out, hold 1 dumbbell between your legs · knees track over toes, squeeze glutes as you stand", 3, "10"),
        ex("Cable Triceps Pushdown", "Hoist H4400 high pulley — push the handle down, elbows tucked · start on the lightest 1–2 pins", 2, "10-12"),
        ex("Ab Crunch", "Hoist ab crunch / low back machine — crunch setting", 2, "12"),
        ex("Plank", "Core · Forearms on floor (or on the bench to make it easier) · straight line from head to heels, squeeze glutes and breathe", 2, "30 sec")
      ]
    };
  }
  const DEFAULT_PLAN_NAMES = { A: 'Squat & Push', B: 'Hinge & Pull', C: 'Full body & Arms' };
  const DEFAULT_SCHEDULE = { 1: 'A', 3: 'B', 5: 'C' };

  function newId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function makeProgram(start, base, name) {
    return {
      id: newId(),
      name: name || 'My plan',
      start,
      end: addDays(addMonths(start, 1), -1),
      schedule: clone(base ? base.schedule : DEFAULT_SCHEDULE),
      planNames: clone(base ? base.planNames : DEFAULT_PLAN_NAMES),
      plans: base ? clone(base.plans) : defaultPlans()
    };
  }
  function defaultSettings() {
    return { startWeight: null, goalWeight: null, weeklyTarget: 3, programs: [], lastBackup: null, measureEvery: 'biweekly', heightCm: null, theme: 'aurora' };
  }
  function freshData() {
    const d = { entries: {}, measurements: {}, settings: defaultSettings() };
    d.settings.programs.push(makeProgram(todayStr()));
    return d;
  }

  /* ---------- Local dates (never toISOString) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const todayStr = () => ymd(new Date());
  function addDays(s, n) { const d = parseYmd(s); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  function addMonths(s, n) {
    const d = parseYmd(s);
    const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return ymd(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last)));
  }
  function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
  function weekDates(ref) { // Monday..Sunday containing ref
    const mon = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - ((ref.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => ymd(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
  }
  const shortDate = (s) => parseYmd(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  /* ---------- Storage (every call wrapped in try/catch) ---------- */
  let storageOK = true;
  function testStorage() {
    try {
      localStorage.setItem('__wc_test', '1');
      localStorage.removeItem('__wc_test');
      return true;
    } catch (e) { return false; }
  }
  function cleanExercise(x) {
    x = x || {};
    return {
      name: typeof x.name === 'string' ? x.name : '',
      desc: typeof x.desc === 'string' ? x.desc : (typeof x.meta === 'string' ? x.meta : ''),
      sets: numOrNull(x.sets),
      reps: x.reps == null ? '' : String(x.reps),
      kg: numOrNull(x.kg !== undefined ? x.kg : x.weight),
      done: !!x.done,
      added: !!x.added
    };
  }
  function cleanPlans(plans) {
    const out = {};
    ['A', 'B', 'C'].forEach((k) => {
      out[k] = Array.isArray(plans && plans[k]) ? plans[k].map(cleanExercise).map(({ done, added, ...rest }) => rest) : [];
    });
    return out;
  }
  function normalize(raw) {
    const data = { entries: {}, measurements: {}, settings: defaultSettings() };
    raw = raw && typeof raw === 'object' ? raw : {};
    const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const s = data.settings;
    s.startWeight = numOrNull(rs.startWeight);
    s.goalWeight = numOrNull(rs.goalWeight);
    s.weeklyTarget = Math.min(7, Math.max(1, numOrNull(rs.weeklyTarget) || 3));
    s.lastBackup = isYmd(rs.lastBackup) ? rs.lastBackup : null;
    s.measureEvery = EVERY[rs.measureEvery] ? rs.measureEvery : 'biweekly';
    s.theme = THEMES[rs.theme] ? rs.theme : 'aurora';
    s.heightCm = numOrNull(rs.heightCm);
    const ms = raw.measurements && typeof raw.measurements === 'object' ? raw.measurements : {};
    Object.keys(ms).forEach((k) => {
      if (!isYmd(k) || !ms[k]) return;
      const m = { notes: typeof ms[k].notes === 'string' ? ms[k].notes : '' };
      MEASURES.forEach(([key]) => { m[key] = numOrNull(ms[k][key]); });
      data.measurements[k] = m;
    });

    const entries = raw.entries && typeof raw.entries === 'object' ? raw.entries : {};
    Object.keys(entries).forEach((k) => {
      if (!isYmd(k)) return;
      const e = entries[k] || {};
      data.entries[k] = {
        type: ['A', 'B', 'C', 'custom', 'rest'].includes(e.type) ? e.type : '',
        exercises: Array.isArray(e.exercises) ? e.exercises.map(cleanExercise) : [],
        calIn: numOrNull(e.calIn),
        calOut: numOrNull(e.calOut),
        weight: numOrNull(e.weight),
        notes: typeof e.notes === 'string' ? e.notes : '',
        mood: typeof e.mood === 'string' ? e.mood : '',
        programId: typeof e.programId === 'string' ? e.programId : ''
      };
    });

    if (Array.isArray(rs.programs) && rs.programs.length) {
      s.programs = rs.programs.filter((p) => p && isYmd(p.start)).map((p) => ({
        id: typeof p.id === 'string' ? p.id : newId(),
        name: typeof p.name === 'string' ? p.name : 'My plan',
        start: p.start,
        end: isYmd(p.end) && p.end >= p.start ? p.end : addDays(addMonths(p.start, 1), -1),
        schedule: p.schedule && typeof p.schedule === 'object' ? p.schedule : clone(DEFAULT_SCHEDULE),
        planNames: Object.assign(clone(DEFAULT_PLAN_NAMES), p.planNames || {}),
        plans: cleanPlans(p.plans)
      }));
    }
    if (!s.programs.length) {
      // Older data (or a fresh restore file): turn the single plan into the first program.
      const keys = Object.keys(data.entries).sort();
      const start = keys.length && keys[0] < todayStr() ? keys[0] : todayStr();
      const p = makeProgram(start);
      if (rs.plans) p.plans = cleanPlans(Object.assign(defaultPlans(), rs.plans));
      if (rs.schedule && typeof rs.schedule === 'object') p.schedule = rs.schedule;
      if (rs.planNames) Object.assign(p.planNames, rs.planNames);
      if (p.end < todayStr()) p.end = addDays(addMonths(todayStr(), 1), -1);
      s.programs.push(p);
    }
    return data;
  }
  function load() {
    try {
      const txt = localStorage.getItem(KEY);
      return txt ? normalize(JSON.parse(txt)) : freshData();
    } catch (e) {
      return freshData();
    }
  }
  function save(quiet) {
    if (!storageOK) { toast('⚠️ Not saved – storage unavailable'); return false; }
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      if (!quiet) savedToast();
      return true;
    } catch (e) {
      toast('⚠️ Not saved – storage unavailable');
      return false;
    }
  }

  /* ---------- Helpers ---------- */
  function numOrNull(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  const $ = (id) => document.getElementById(id);
  function el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach((k) => {
      const v = attrs[k];
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v);
    });
    (children || []).forEach((c) => c && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }
  const fmtKg = (n) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const fmtInt = (n) => Math.round(n).toLocaleString();
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const isWorkout = (e) => !!e && WORKOUT_TYPES.includes(e.type);

  function getEntry(date) { return data.entries[date]; }
  function ensureEntry(date) {
    if (!data.entries[date]) {
      data.entries[date] = { type: '', exercises: [], calIn: null, calOut: null, weight: null, notes: '', mood: '', programId: '' };
    }
    return data.entries[date];
  }
  function pruneEntry(date) {
    const e = data.entries[date];
    if (e && !e.type && !e.exercises.length && e.calIn == null && e.calOut == null && e.weight == null && !e.notes.trim() && !e.mood) {
      delete data.entries[date];
    }
  }

  /* ---------- Toast + confetti ---------- */
  let toastTimer, savedTimer;
  function toast(msg, ms) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 1400);
  }
  function savedToast() { // debounced so typing doesn't spam
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => toast('Saved ✓'), 500);
  }
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = $('confetti');
    const palette = (THEMES[data.settings.theme] || THEMES.aurora).confetti;
    for (let i = 0; i < 70; i++) {
      const c = el('i', {
        style: 'left:' + (Math.random() * 100) + 'vw;background:' + palette[i % palette.length] +
          ';--dx:' + ((Math.random() - .5) * 160) + 'px;--rot:' + (Math.random() * 720 - 360) + 'deg' +
          ';animation-delay:' + (Math.random() * .35) + 's;animation-duration:' + (1.4 + Math.random() * .9) + 's'
      });
      box.appendChild(c);
    }
    setTimeout(() => { box.textContent = ''; }, 2800);
  }

  /* ---------- State ---------- */
  let data = freshData();
  let selected = todayStr();
  let viewYear, viewMonth;
  let planTab = 'A';
  let editingProgramId = null;
  const openEdits = new Set(); // exercise rows (by index) with their editor open

  /* ---------- Programs ---------- */
  function programs() { return data.settings.programs; }
  function programFor(date) {
    const ps = programs().slice().sort((a, b) => a.start.localeCompare(b.start));
    const inside = ps.filter((p) => p.start <= date && date <= p.end);
    if (inside.length) return { p: inside[inside.length - 1], inRange: true };
    const before = ps.filter((p) => p.start <= date);
    return { p: before.length ? before[before.length - 1] : ps[0], inRange: false };
  }
  function programStatus(p) {
    const t = todayStr();
    if (p.end < t) return 'finished';
    if (p.start > t) return 'upcoming';
    return 'current';
  }
  function plannedFor(date) {
    const { p, inRange } = programFor(date);
    if (!inRange) return '';
    const v = p.schedule[parseYmd(date).getDay()];
    return v === 'A' || v === 'B' || v === 'C' ? v : '';
  }
  function editingProgram() {
    return programs().find((p) => p.id === editingProgramId) || programFor(todayStr()).p;
  }

  /* ---------- Hero ---------- */
  function renderHero() {
    const h = new Date().getHours();
    $('greeting').textContent = h < 5 ? 'Night owl 🌙' : h < 12 ? 'Good morning ☀️' : h < 18 ? 'Good afternoon 👋' : 'Good evening 🌆';
    const today = todayStr();
    const week = weekDates(new Date());
    const target = data.settings.weeklyTarget || 3;
    let count = 0;
    const box = $('weekBubbles');
    box.textContent = '';
    week.forEach((d, i) => {
      const e = getEntry(d);
      const cls = ['bubble'];
      let txt = 'MTWTFSS'[i];
      if (isWorkout(e)) { cls.push('done'); txt = '✓'; count++; } else if (e && e.type === 'rest') { cls.push('rest'); txt = '😴'; }
      if (d === today) cls.push('today');
      box.appendChild(el('span', { class: cls.join(' '), text: txt }));
    });
    $('weekTitle').textContent = 'This week · ' + count + ' / ' + target;
    $('weekMsg').textContent = count >= target ? 'Goal smashed! 🎉' : (target - count) + ' more to go 💪';

    // Program line
    const { p, inRange } = programFor(today);
    const line = $('programLine');
    line.textContent = '';
    if (inRange) {
      const left = daysBetween(today, p.end);
      line.appendChild(document.createTextNode('📚 ' + p.name + ' · ' + (left === 0 ? 'last day today' : left + ' day' + (left === 1 ? '' : 's') + ' left')));
      if (left <= 7) {
        line.appendChild(document.createTextNode(' · '));
        line.appendChild(el('a', { href: '#settings', text: 'extend or start new', onclick: openSettings }));
      }
    } else {
      line.appendChild(document.createTextNode('📚 No program running today · '));
      line.appendChild(el('a', { href: '#settings', text: 'set one up', onclick: openSettings }));
    }
    if (daysBetween(today, nextDue()) <= 0) {
      line.appendChild(el('a', {
        class: 'hero-due', href: '#bodyCard', text: '📏 Body check-in due – tap to add',
        onclick: (ev) => { ev.preventDefault(); openBodyForm(today); }
      }));
    }

    // Call to action
    const cta = $('heroCta');
    const e = getEntry(today);
    const planned = plannedFor(today);
    cta.hidden = false;
    if (isWorkout(e) && e.exercises.length) {
      const done = e.exercises.filter((x) => x.done).length;
      if (done === e.exercises.length) {
        cta.textContent = '✅ Today\'s workout is done – nice work!';
      } else {
        cta.textContent = '▶ Continue today\'s workout (' + done + '/' + e.exercises.length + ')';
      }
      cta.onclick = () => selectDate(today, true);
    } else if (!e || !e.type) {
      if (planned) {
        cta.textContent = '▶ Start today\'s ' + TYPE_META[planned].label + ' · ' + (p.planNames[planned] || '') + ' ' + TYPE_META[planned].emoji;
        cta.onclick = () => { selectDate(today, true); setType(planned); };
      } else {
        cta.textContent = '＋ Log today';
        cta.onclick = () => selectDate(today, true);
      }
    } else {
      cta.hidden = true;
    }
  }
  function openSettings(ev, targetId) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const sheet = $('settings');
    sheet.hidden = false;
    document.body.classList.add('sheet-open');
    renderSettings();
    renderBody();
    const target = typeof targetId === 'string' ? $(targetId) : null;
    if (target) target.scrollIntoView({ block: 'start' }); else sheet.scrollTop = 0;
    $('closeSettings').focus({ preventScroll: true });
  }
  function closeSettings() {
    $('settings').hidden = true;
    document.body.classList.remove('sheet-open');
    $('openSettings').focus({ preventScroll: true });
  }

  /* ---------- Stats ---------- */
  function renderStats() {
    const week = weekDates(new Date());
    let wk = 0, total = 0, calIn = 0, calOut = 0;
    Object.keys(data.entries).forEach((d) => {
      const e = data.entries[d];
      if (isWorkout(e)) total++;
      if (d >= week[0] && d <= week[6]) {
        if (isWorkout(e)) wk++;
        calIn += e.calIn || 0;
        calOut += e.calOut || 0;
      }
    });
    $('statWeek').textContent = wk;
    $('statTotal').textContent = total;
    $('statCalIn').textContent = fmtInt(calIn);
    $('statCalOut').textContent = fmtInt(calOut);
  }

  /* ---------- Goal ---------- */
  function latestWeight(before) {
    const days = Object.keys(data.entries).sort();
    for (let i = days.length - 1; i >= 0; i--) {
      if (before && days[i] >= before) continue;
      const w = data.entries[days[i]].weight;
      if (w != null) return { w, date: days[i] };
    }
    return null;
  }
  function renderGoal() {
    const card = $('goalCard');
    card.textContent = '';
    const { startWeight: start, goalWeight: goal } = data.settings;
    if (start == null || goal == null || start === goal) {
      card.appendChild(el('div', { class: 'goal-head' }, [el('h2', { text: '🎯 Weight goal' })]));
      card.appendChild(el('p', { class: 'muted' }, [
        el('a', { href: '#settings', class: 'goal-link', text: 'Set your goal in Settings →', onclick: openSettings })
      ]));
      return;
    }
    const latest = latestWeight();
    const now = latest ? latest.w : start;
    const losing = goal < start;
    const totalDelta = Math.abs(start - goal);
    const done = losing ? start - now : now - start;
    const pct = Math.max(0, Math.min(100, (done / totalDelta) * 100));
    const reached = losing ? now <= goal : now >= goal;
    const verb = losing ? 'lost' : 'gained';

    card.appendChild(el('div', { class: 'goal-head' }, [
      el('h2', { text: '🎯 Weight goal' }),
      el('span', { class: 'goal-big', text: Math.round(pct) + '%' })
    ]));
    card.appendChild(el('p', {
      text: 'Now ' + fmtKg(now) + ' kg · ' + fmtKg(Math.max(0, done)) + ' of ' + fmtKg(totalDelta) + ' kg ' + verb
    }));
    card.appendChild(el('div', {
      class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct))
    }, [
      el('span', { style: 'width:' + pct.toFixed(1) + '%' }),
      el('i', { class: 'runner', style: 'left:' + Math.min(96, Math.max(4, pct)).toFixed(1) + '%', text: reached ? '🏆' : '🏃', 'aria-hidden': 'true' })
    ]));
    card.appendChild(el('div', { class: 'bar-ends' }, [
      el('span', { text: 'Start ' + fmtKg(start) + ' kg' }),
      el('span', { text: '🏁 ' + fmtKg(goal) + ' kg' })
    ]));
    if (reached) {
      card.appendChild(el('p', { class: 'congrats', text: '🎉 Congratulations – you reached your goal!' }));
    } else {
      card.appendChild(el('p', { text: fmtKg(Math.abs(now - goal)) + ' kg to go' }));
    }
    if (!latest) card.appendChild(el('p', { class: 'muted', text: 'Log your weight on a day to update this.' }));
  }

  /* ---------- Calendar ---------- */
  function renderCalendar() {
    const grid = $('calGrid');
    grid.textContent = '';
    const first = new Date(viewYear, viewMonth, 1);
    $('monthLabel').textContent = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const offset = (first.getDay() + 6) % 7;
    const today = todayStr();
    for (let i = 0; i < 42; i++) {
      const d = new Date(viewYear, viewMonth, 1 - offset + i);
      const key = ymd(d);
      const e = getEntry(key);
      let tagText = '', tagCls = 'tag empty';
      if (e && e.type) {
        tagText = e.type === 'custom' ? '★' : e.type === 'rest' ? '–' : e.type;
        tagCls = 'tag t-' + e.type;
      } else {
        const planned = plannedFor(key);
        if (planned) { tagText = planned; tagCls = 'tag planned t-' + planned; }
      }
      const cls = ['day-cell'];
      if (d.getMonth() !== viewMonth) cls.push('other');
      if (key === today) cls.push('today');
      if (key === selected) cls.push('selected');
      const dots = el('span', { class: 'dots' });
      if (isWorkout(e)) dots.appendChild(el('i', { class: 'dot dot-w' }));
      if (e && (e.calIn != null || e.calOut != null)) dots.appendChild(el('i', { class: 'dot dot-c' }));
      if (data.measurements[key]) dots.appendChild(el('i', { class: 'dot dot-m' }));
      const label = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) +
        (e && e.type ? ', ' + TYPE_META[e.type].label : tagText ? ', planned Day ' + tagText : '');
      grid.appendChild(el('button', {
        type: 'button', class: cls.join(' '), 'aria-label': label,
        'aria-pressed': key === selected ? 'true' : 'false',
        onclick: () => selectDate(key, true)
      }, [
        el('span', { class: 'num', text: String(d.getDate()) }),
        el('span', { class: tagCls, text: tagText || '·' }),
        dots
      ]));
    }
  }
  function selectDate(key, scroll) {
    if (key !== selected) openEdits.clear();
    selected = key;
    const d = parseYmd(key);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    renderCalendar();
    renderDay();
    if (scroll) $('dayPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Day panel ---------- */
  function relativeWord(date) {
    const n = daysBetween(todayStr(), date);
    if (n === 0) return 'Today';
    if (n === -1) return 'Yesterday';
    if (n === 1) return 'Tomorrow';
    return n < 0 ? Math.abs(n) + ' days ago' : 'In ' + n + ' days';
  }
  function renderTypeCards() {
    const box = $('typeBtns');
    box.textContent = '';
    const e = getEntry(selected);
    const type = e ? e.type : '';
    const { p } = programFor(selected);
    const planned = plannedFor(selected);
    ['A', 'B', 'C', 'custom', 'rest'].forEach((t) => {
      const m = TYPE_META[t];
      let sub = m.sub || p.planNames[t] || '';
      if (!type && planned === t) sub = '📌 Planned · ' + sub;
      box.appendChild(el('button', {
        type: 'button', class: 'type-card k-' + t + (!type && planned === t ? ' planned-today' : ''),
        'aria-pressed': type === t ? 'true' : 'false',
        onclick: () => setType(t)
      }, [
        el('span', { class: 'te', 'aria-hidden': 'true', text: m.emoji }),
        el('span', null, [el('b', { text: m.label }), el('small', { text: sub })])
      ]));
    });
  }
  function setType(type) {
    const e = ensureEntry(selected);
    if (e.type === type) return;
    const hasWork = e.exercises.some((x) => x.done) || (e.type === 'custom' && e.exercises.some((x) => x.name));
    if (hasWork && !confirm('Switch to ' + TYPE_META[type].label + '? This replaces the exercises on this day.')) return;
    const { p } = programFor(selected);
    e.type = type;
    e.programId = '';
    openEdits.clear();
    if (type === 'A' || type === 'B' || type === 'C') {
      e.exercises = (p.plans[type] || []).map((x) => Object.assign(cleanExercise(x), { done: false, added: false }));
      e.programId = p.id;
    } else if (type === 'custom') {
      e.exercises = [cleanExercise({ added: false })];
      openEdits.add(0);
    } else {
      e.exercises = [];
    }
    save();
    renderDay();
    renderCalendar();
    renderStats();
    renderHero();
    if (type === 'custom') {
      const first = $('exerciseList').querySelector('.ex-edit input');
      if (first) first.focus();
    }
  }
  function chipsFor(item) {
    const chips = [];
    if (item.sets != null) chips.push(item.sets + ' sets');
    if (item.reps) chips.push(item.reps + ' reps');
    if (item.kg != null) chips.push(item.kg > 0 ? fmtKg(item.kg) + ' kg' : 'bodyweight');
    return chips;
  }
  function fillInfo(info, item) {
    info.textContent = '';
    info.appendChild(el('div', { class: 'ex-title', text: item.name || 'New exercise' }));
    info.appendChild(el('div', { class: 'ex-chips' }, chipsFor(item).map((c) => el('span', { text: c }))));
    if (item.desc) info.appendChild(el('div', { class: 'ex-desc', text: item.desc }));
  }
  function editFields(item, onChange) {
    const f = (field, parse) => (ev) => { item[field] = parse ? numOrNull(ev.target.value) : ev.target.value; onChange(); };
    return [
      el('label', { class: 'wide' }, ['Exercise', el('input', { type: 'text', value: item.name || '', placeholder: 'Exercise name', autocomplete: 'off', oninput: f('name') })]),
      el('label', { class: 'wide' }, ['How to (optional)', el('input', { type: 'text', value: item.desc || '', placeholder: 'Short tip', oninput: f('desc') })]),
      el('label', null, ['Sets', el('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: item.sets ?? '', oninput: f('sets', true) })]),
      el('label', null, ['Reps', el('input', { type: 'text', value: item.reps ?? '', placeholder: 'e.g. 10', oninput: f('reps') })]),
      el('label', null, ['kg', el('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.5', value: item.kg ?? '', placeholder: '–', oninput: f('kg', true) })])
    ];
  }
  function renderProgress(e) {
    const n = e.exercises.length;
    const done = e.exercises.filter((x) => x.done).length;
    $('doneLabel').textContent = n ? (done === n ? '🎉 All done!' : done + ' / ' + n + ' done') : 'No exercises yet';
    $('doneBar').style.width = (n ? (done / n) * 100 : 0) + '%';
    return { n, done };
  }
  function renderExercises() {
    const list = $('exerciseList');
    list.textContent = '';
    const e = getEntry(selected);
    const type = e ? e.type : '';
    const isW = WORKOUT_TYPES.includes(type);
    $('workoutBox').hidden = !isW;
    $('restMsg').hidden = type !== 'rest';
    if (!isW) return;
    renderProgress(e);
    e.exercises.forEach((item, i) => {
      const row = el('div', { class: 'ex' + (item.done ? ' done' : '') });
      const info = el('div', { class: 'ex-info' });
      fillInfo(info, item);
      const check = el('button', {
        type: 'button', class: 'check', text: '✓',
        'aria-label': (item.done ? 'Mark not done: ' : 'Mark done: ') + (item.name || 'exercise'),
        'aria-pressed': item.done ? 'true' : 'false',
        onclick: () => {
          item.done = !item.done;
          row.classList.toggle('done', item.done);
          check.setAttribute('aria-pressed', item.done ? 'true' : 'false');
          save(true);
          const { n, done } = renderProgress(e);
          renderHero();
          if (item.done && done === n) { confetti(); toast('Workout complete! 🎉', 2200); }
        }
      });
      const isOpen = openEdits.has(i);
      const editBtn = el('button', {
        type: 'button', class: 'edit-btn', text: isOpen ? 'Close' : 'Edit', 'aria-expanded': isOpen ? 'true' : 'false',
        onclick: () => { if (openEdits.has(i)) openEdits.delete(i); else openEdits.add(i); renderExercises(); }
      });
      row.appendChild(el('div', { class: 'ex-main' }, [check, info, editBtn]));
      if (isOpen) {
        const fields = editFields(item, () => { fillInfo(info, item); save(); });
        const canRemove = item.added || type === 'custom';
        fields.push(el('div', { class: 'row-actions' }, [
          canRemove ? el('button', {
            type: 'button', class: 'btn danger small', text: 'Remove',
            onclick: () => { e.exercises.splice(i, 1); openEdits.clear(); save(); renderExercises(); renderHero(); }
          }) : el('span'),
          el('button', { type: 'button', class: 'btn small', text: 'Done', onclick: () => { openEdits.delete(i); renderExercises(); } })
        ]));
        row.appendChild(el('div', { class: 'ex-edit' }, fields));
      }
      list.appendChild(row);
    });
  }
  function renderMoods() {
    const box = $('moods');
    box.textContent = '';
    const e = getEntry(selected);
    MOODS.forEach(([m, label]) => {
      box.appendChild(el('button', {
        type: 'button', text: m, 'aria-label': 'Mood: ' + label,
        'aria-pressed': e && e.mood === m ? 'true' : 'false',
        onclick: () => {
          const en = ensureEntry(selected);
          en.mood = en.mood === m ? '' : m;
          pruneEntry(selected);
          save();
          renderMoods();
        }
      }));
    });
  }
  function renderDay() {
    const d = parseYmd(selected);
    const { p, inRange } = programFor(selected);
    $('dayKicker').textContent = relativeWord(selected) + (inRange ? ' · ' + p.name : '');
    $('dayTitle').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    const e = getEntry(selected);
    $('dayEmoji').textContent = e && e.type ? TYPE_META[e.type].emoji : '📅';
    renderTypeCards();
    renderExercises();
    $('calIn').value = e && e.calIn != null ? e.calIn : '';
    $('calOut').value = e && e.calOut != null ? e.calOut : '';
    $('weight').value = e && e.weight != null ? e.weight : '';
    const prev = latestWeight(selected);
    $('weight').placeholder = prev ? fmtKg(prev.w) : 'kg';
    $('notes').value = e ? e.notes : '';
    renderMoods();
  }
  function setDayField(id, value) {
    const e = ensureEntry(selected);
    e[id] = value;
    pruneEntry(selected);
    save();
    renderStats();
    renderCalendar();
    if (id === 'weight') renderGoal();
  }
  function bindDayFields() {
    $('addExercise').addEventListener('click', () => {
      const e = ensureEntry(selected);
      e.exercises.push(cleanExercise({ added: true }));
      openEdits.add(e.exercises.length - 1);
      save();
      renderExercises();
      renderHero();
      const rows = $('exerciseList').querySelectorAll('.ex');
      const last = rows[rows.length - 1];
      const inp = last && last.querySelector('.ex-edit input');
      if (inp) inp.focus();
    });
    [['calIn', true], ['calOut', true], ['weight', true], ['notes', false]].forEach(([id, isNum]) => {
      $(id).addEventListener('input', (ev) => setDayField(id, isNum ? numOrNull(ev.target.value) : ev.target.value));
    });
    document.querySelectorAll('.quick').forEach((q) => {
      q.addEventListener('click', (ev) => {
        const b = ev.target.closest('button[data-add]');
        if (!b) return;
        const id = q.dataset.target;
        const v = (numOrNull($(id).value) || 0) + Number(b.dataset.add);
        $(id).value = v;
        setDayField(id, v);
      });
    });
    const stepWeight = (delta) => {
      const prev = latestWeight(selected);
      const base = numOrNull($('weight').value) ?? (prev ? prev.w : data.settings.startWeight) ?? 0;
      const v = Math.max(0, Math.round((base + (numOrNull($('weight').value) == null && base ? 0 : delta)) * 10) / 10);
      $('weight').value = v;
      setDayField('weight', v);
    };
    $('wMinus').addEventListener('click', () => stepWeight(-0.1));
    $('wPlus').addEventListener('click', () => stepWeight(0.1));
    $('clearDay').addEventListener('click', () => {
      if (!getEntry(selected)) return;
      if (!confirm('Clear everything logged on this day?')) return;
      delete data.entries[selected];
      openEdits.clear();
      save();
      renderAll();
    });
  }

  /* ---------- Body check-ins ---------- */
  function checkinDates() { return Object.keys(data.measurements).sort(); }
  function nextDue() {
    const ds = checkinDates();
    if (!ds.length) return todayStr();
    const last = ds[ds.length - 1];
    const ev = data.settings.measureEvery;
    return ev === 'weekly' ? addDays(last, 7) : ev === 'monthly' ? addMonths(last, 1) : addDays(last, 14);
  }
  const fmt1 = (n) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 });
  function deltaEl(key, diff, label) {
    if (diff == null || Math.abs(diff) < 0.05) return el('span', { text: '= ' + label });
    const cls = LOWER_IS_BETTER.includes(key) ? (diff < 0 ? '' : 'up') : 'n';
    return el('span', null, [el('b', { class: cls, text: (diff < 0 ? '▼' : '▲') + fmt1(Math.abs(diff)) }), ' ' + label]);
  }
  function sparkline(vals) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 26');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'spark');
    svg.setAttribute('aria-hidden', 'true');
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    const pts = vals.map((v, i) => [4 + (i / (vals.length - 1)) * 92, 22 - ((v - min) / span) * 18]);
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '));
    pl.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(pl);
    const c = document.createElementNS(NS, 'circle');
    const last = pts[pts.length - 1];
    c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', '2.6');
    svg.appendChild(c);
    return svg;
  }
  function renderBody() {
    const today = todayStr();
    const ds = checkinDates();
    const due = nextDue();
    const n = daysBetween(today, due);
    const dueEl = $('bodyDue');
    dueEl.className = 'due' + (n <= 0 ? ' now' : '');
    dueEl.textContent = n <= 0 ? (ds.length ? '⏰ Due now' : '✨ Start now') : 'Next in ' + n + ' day' + (n === 1 ? '' : 's');
    const every = EVERY[data.settings.measureEvery];
    $('bodyHint').textContent = ds.length
      ? 'Last check-in ' + shortDate(ds[ds.length - 1]) + ' · ' + every + ' · next ' + shortDate(due) + '.'
      : 'Measure ' + every + ' to see changes the scale can\u2019t show. Waist going down while weight stays the same means less fat and more muscle 💪';

    // Summary tiles
    const grid = $('bodySummary');
    grid.textContent = '';
    MEASURES.forEach(([key, label, unit]) => {
      const series = ds.filter((d) => data.measurements[d][key] != null).map((d) => data.measurements[d][key]);
      if (!series.length) return;
      const latest = series[series.length - 1];
      const tile = el('div', { class: 'm-tile' }, [
        el('div', { class: 'm-label', text: label }),
        el('div', { class: 'm-value' }, [fmt1(latest), el('small', { text: unit })])
      ]);
      if (series.length > 1) {
        tile.appendChild(el('div', { class: 'm-delta' }, [
          deltaEl(key, latest - series[series.length - 2], 'vs last'), ' · ',
          deltaEl(key, latest - series[0], 'since start')
        ]));
        tile.appendChild(sparkline(series));
      } else {
        tile.appendChild(el('div', { class: 'm-delta', text: 'First check-in' }));
      }
      grid.appendChild(tile);
    });

    // Ratios from the latest check-in that has them
    const ratios = $('bodyRatios');
    ratios.textContent = '';
    const latestWith = (keys) => { for (let i = ds.length - 1; i >= 0; i--) { const m = data.measurements[ds[i]]; if (keys.every((k) => m[k] != null)) return m; } return null; };
    const wh = latestWith(['waist', 'hips']);
    if (wh && wh.hips > 0) {
      ratios.appendChild(el('div', { class: 'ratio' }, [
        el('div', null, ['Waist-to-hip ', el('b', { text: (wh.waist / wh.hips).toFixed(2) })]),
        el('span', { text: 'lower is healthier · common guides: under 0.85 (women), 0.90 (men)' })
      ]));
    }
    const h = data.settings.heightCm;
    const w = latestWith(['waist']);
    if (w && h > 0) {
      ratios.appendChild(el('div', { class: 'ratio' }, [
        el('div', null, ['Waist-to-height ', el('b', { text: (w.waist / h).toFixed(2) })]),
        el('span', { text: 'under 0.50 is a common healthy guide' })
      ]));
    }

    const addBtn = $('bodyAddBtn');
    addBtn.textContent = data.measurements[today] ? '✏️ Edit today\u2019s check-in' : '＋ Add a check-in';
    addBtn.hidden = !$('bodyForm').hidden;

    // History
    $('bodyCount').textContent = ds.length ? '(' + ds.length + ')' : '';
    $('bodyHistoryBox').hidden = !ds.length;
    const hist = $('bodyHistory');
    hist.textContent = '';
    ds.slice().reverse().forEach((d) => {
      const m = data.measurements[d];
      const vals = MEASURES.filter(([k]) => m[k] != null).map(([k, label, unit]) => label + ' ' + fmt1(m[k]) + (unit === '%' ? '%' : ' ' + unit)).join(' · ');
      hist.appendChild(el('button', { type: 'button', class: 'h-row', onclick: () => openBodyForm(d) }, [
        el('div', null, [
          el('div', { class: 'h-date', text: parseYmd(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }),
          el('div', { class: 'h-vals', text: vals || (m.notes ? m.notes : '—') })
        ]),
        el('span', { class: 'h-edit', text: 'Edit' })
      ]));
    });

    // Settings bits
    $('measureEvery').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === data.settings.measureEvery ? 'true' : 'false'));
    if (document.activeElement !== $('heightCm')) $('heightCm').value = h != null ? h : '';
  }
  function previousCheckin(date, key) {
    const ds = checkinDates().filter((d) => d < date);
    for (let i = ds.length - 1; i >= 0; i--) if (data.measurements[ds[i]][key] != null) return data.measurements[ds[i]][key];
    return null;
  }
  function fillBodyForm(date) {
    const m = data.measurements[date];
    const e = getEntry(date);
    MEASURES.forEach(([key]) => {
      const inp = $('m_' + key);
      let v = m ? m[key] : null;
      if (v == null && key === 'weight' && e && e.weight != null) v = e.weight;
      inp.value = v != null ? v : '';
      const prev = previousCheckin(date, key);
      inp.placeholder = prev != null ? 'last ' + fmt1(prev) : '–';
    });
    $('bodyNotes').value = m ? m.notes : '';
    $('bodyDelete').hidden = !m;
    $('bodySave').textContent = m ? 'Save changes' : 'Save check-in';
  }
  function openBodyForm(date) {
    $('bodyForm').hidden = false;
    $('bodyAddBtn').hidden = true;
    $('bodyDate').value = date;
    fillBodyForm(date);
    $('bodyCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function closeBodyForm() {
    $('bodyForm').hidden = true;
    renderBody();
  }
  function bindBody() {
    const box = $('bodyInputs');
    MEASURES.forEach(([key, label, unit, tip]) => {
      box.appendChild(el('label', null, [
        label + ' (' + unit + ')',
        el('small', { text: tip }),
        el('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.1', id: 'm_' + key })
      ]));
    });
    $('bodyAddBtn').addEventListener('click', () => openBodyForm(todayStr()));
    $('bodyCancel').addEventListener('click', closeBodyForm);
    $('bodyDate').addEventListener('change', (ev) => {
      if (!isYmd(ev.target.value)) { ev.target.value = todayStr(); }
      fillBodyForm(ev.target.value);
    });
    $('bodyForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const date = isYmd($('bodyDate').value) ? $('bodyDate').value : todayStr();
      const m = { notes: $('bodyNotes').value.trim() };
      let any = false;
      MEASURES.forEach(([key]) => { m[key] = numOrNull($('m_' + key).value); if (m[key] != null) any = true; });
      if (!any) { toast('Add at least one measurement'); return; }
      data.measurements[date] = m;
      if (m.weight != null) ensureEntry(date).weight = m.weight;
      save(true);
      toast('Check-in saved 📏', 1800);
      $('bodyForm').hidden = true;
      renderAll();
    });
    $('bodyDelete').addEventListener('click', () => {
      const date = $('bodyDate').value;
      if (!data.measurements[date]) return;
      if (!confirm('Delete the check-in on ' + shortDate(date) + '?')) return;
      delete data.measurements[date];
      save();
      $('bodyForm').hidden = true;
      renderAll();
    });
    $('measureEvery').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-v]');
      if (!b) return;
      data.settings.measureEvery = b.dataset.v;
      save();
      renderBody(); renderHero();
    });
    $('heightCm').addEventListener('input', (ev) => {
      data.settings.heightCm = numOrNull(ev.target.value);
      save();
      renderBody();
    });
  }

  /* ---------- Theme ---------- */
  function applyTheme() {
    const name = THEMES[data.settings.theme] ? data.settings.theme : 'aurora';
    document.documentElement.setAttribute('data-theme', name);
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas[0]) metas[0].setAttribute('content', THEMES[name].bar[0]);
    if (metas[1]) metas[1].setAttribute('content', THEMES[name].bar[1]);
  }
  function renderThemePicker() {
    const box = $('themePicker');
    box.textContent = '';
    Object.keys(THEMES).forEach((key) => {
      const t = THEMES[key];
      box.appendChild(el('button', {
        type: 'button', class: 'theme-btn', 'aria-pressed': data.settings.theme === key ? 'true' : 'false',
        onclick: () => {
          data.settings.theme = key;
          applyTheme();
          save(true);
          renderThemePicker();
          toast(t.name + ' theme on ✨');
        }
      }, [
        el('span', { class: 'sw', style: 'background:' + t.sw }, t.dots.map((c) => el('i', { style: 'background:' + c }))),
        el('span', { class: 'nm', text: t.name })
      ]));
    });
  }

  /* ---------- Settings ---------- */
  function renderProgramsList() {
    const box = $('programsList');
    box.textContent = '';
    const cur = editingProgram();
    programs().slice().sort((a, b) => b.start.localeCompare(a.start)).forEach((p) => {
      const st = programStatus(p);
      const extend = (fn) => () => {
        p.end = fn(p.end);
        save();
        toast('Extended to ' + shortDate(p.end) + ' 🙌');
        renderSettings(); renderHero(); renderCalendar(); renderDay();
      };
      box.appendChild(el('div', { class: 'prog' + (p.id === cur.id ? ' editing' : '') }, [
        el('div', { class: 'prog-top' }, [
          el('div', null, [
            el('div', { class: 'prog-name', text: p.name || 'Untitled program' }),
            el('div', { class: 'prog-dates', text: shortDate(p.start) + ' → ' + shortDate(p.end) + ' · ' + (daysBetween(p.start, p.end) + 1) + ' days' })
          ]),
          el('span', { class: 'badge ' + st, text: st === 'current' ? 'Now' : st === 'upcoming' ? 'Upcoming' : 'Finished' })
        ]),
        el('div', { class: 'prog-actions' }, [
          el('button', { type: 'button', class: 'btn small ghost', text: '+1 week', onclick: extend((e) => addDays(e, 7)) }),
          el('button', { type: 'button', class: 'btn small ghost', text: '+1 month', onclick: extend((e) => addMonths(e, 1)) }),
          el('button', {
            type: 'button', class: 'btn small', text: p.id === cur.id ? 'Editing ✓' : 'Edit',
            onclick: () => { editingProgramId = p.id; renderSettings(); $('programEditor').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          })
        ])
      ]));
    });
  }
  function renderSchedule(p) {
    const box = $('schedule');
    box.textContent = '';
    WEEKDAYS.forEach(([dow, name]) => {
      const v = p.schedule[dow] || '';
      box.appendChild(el('div', { class: 'sched-day' }, [
        name,
        el('button', {
          type: 'button', class: v ? 't-' + v : '', text: v || '—', 'aria-label': name + ': ' + (v ? 'Day ' + v : 'nothing planned'),
          onclick: () => {
            const order = ['', 'A', 'B', 'C'];
            const next = order[(order.indexOf(v) + 1) % order.length];
            if (next) p.schedule[dow] = next; else delete p.schedule[dow];
            save();
            renderSchedule(p); renderCalendar(); renderDay(); renderHero();
          }
        })
      ]));
    });
  }
  function renderPlanEditor() {
    const p = editingProgram();
    const tabs = $('planTabs');
    tabs.textContent = '';
    ['A', 'B', 'C'].forEach((k) => {
      tabs.appendChild(el('button', {
        type: 'button', role: 'tab', 'aria-selected': k === planTab ? 'true' : 'false',
        text: TYPE_META[k].emoji + ' ' + TYPE_META[k].label,
        onclick: () => { planTab = k; renderPlanEditor(); }
      }));
    });
    $('planName').value = p.planNames[planTab] || '';
    const list = $('planEditor');
    list.textContent = '';
    const plan = p.plans[planTab] = p.plans[planTab] || [];
    if (!plan.length) list.appendChild(el('p', { class: 'hint', text: 'No exercises in this plan yet.' }));
    plan.forEach((item, i) => {
      const fields = editFields(item, () => save());
      fields.push(el('div', { class: 'row-actions' }, [
        el('span', { class: 'hint', text: '#' + (i + 1) }),
        el('button', { type: 'button', class: 'btn danger small', text: 'Remove', onclick: () => { plan.splice(i, 1); save(); renderPlanEditor(); } })
      ]));
      list.appendChild(el('div', { class: 'ex plan-row' }, [el('div', { class: 'ex-edit' }, fields)]));
    });
  }
  function renderSettings() {
    const s = data.settings;
    $('startWeight').value = s.startWeight != null ? s.startWeight : '';
    $('goalWeight').value = s.goalWeight != null ? s.goalWeight : '';
    $('weeklyTarget').value = s.weeklyTarget || 3;
    renderProgramsList();
    const p = editingProgram();
    $('editorTitle').textContent = '✏️ Editing: ' + (p.name || 'Untitled program');
    $('progName').value = p.name;
    $('progStart').value = p.start;
    $('progEnd').value = p.end;
    $('deleteProgram').hidden = programs().length < 2;
    renderSchedule(p);
    renderPlanEditor();
    $('lastBackup').textContent = s.lastBackup ? 'Last backup: ' + parseYmd(s.lastBackup).toLocaleDateString() : 'No backup yet.';
  }
  function bindSettings() {
    ['startWeight', 'goalWeight'].forEach((id) => {
      $(id).addEventListener('input', (ev) => { data.settings[id] = numOrNull(ev.target.value); save(); renderGoal(); });
    });
    $('weeklyTarget').addEventListener('input', (ev) => {
      const n = numOrNull(ev.target.value);
      if (n == null) return;
      data.settings.weeklyTarget = Math.min(7, Math.max(1, Math.round(n)));
      save(); renderHero();
    });
    $('progName').addEventListener('input', (ev) => {
      const p = editingProgram();
      p.name = ev.target.value;
      save();
      $('editorTitle').textContent = '✏️ Editing: ' + (p.name || 'Untitled program');
      renderProgramsList(); renderHero(); renderDay();
    });
    $('progStart').addEventListener('change', (ev) => {
      const p = editingProgram();
      if (!isYmd(ev.target.value)) { ev.target.value = p.start; return; }
      p.start = ev.target.value;
      if (p.end < p.start) { p.end = addDays(addMonths(p.start, 1), -1); $('progEnd').value = p.end; }
      save(); renderProgramsList(); renderHero(); renderCalendar(); renderDay();
    });
    $('progEnd').addEventListener('change', (ev) => {
      const p = editingProgram();
      if (!isYmd(ev.target.value) || ev.target.value < p.start) { ev.target.value = p.end; toast('End must be after the start'); return; }
      p.end = ev.target.value;
      save(); renderProgramsList(); renderHero(); renderCalendar(); renderDay();
    });
    $('newProgram').addEventListener('click', () => {
      const today = todayStr();
      const cur = programFor(today).p;
      const latestEnd = programs().reduce((m, p) => (p.end > m ? p.end : m), '');
      const start = latestEnd >= today ? addDays(latestEnd, 1) : today;
      const p = makeProgram(start, cur, 'Program ' + (programs().length + 1));
      programs().push(p);
      editingProgramId = p.id;
      planTab = 'A';
      save(true);
      toast('New program from ' + shortDate(start) + ' – change its exercises below ✏️', 2600);
      renderSettings(); renderHero(); renderCalendar(); renderDay();
      $('programEditor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('deleteProgram').addEventListener('click', () => {
      const p = editingProgram();
      if (programs().length < 2) return;
      if (!confirm('Delete the program "' + (p.name || 'Untitled') + '"? Days you already logged stay as they are.')) return;
      data.settings.programs = programs().filter((x) => x.id !== p.id);
      editingProgramId = null;
      save();
      renderSettings(); renderHero(); renderCalendar(); renderDay();
    });
    $('planName').addEventListener('input', (ev) => {
      editingProgram().planNames[planTab] = ev.target.value;
      save();
      renderDay(); renderHero();
    });
    $('addPlanExercise').addEventListener('click', () => {
      editingProgram().plans[planTab].push({ name: '', desc: '', sets: 3, reps: '10', kg: null });
      save();
      renderPlanEditor();
      const rows = $('planEditor').querySelectorAll('.ex');
      const last = rows[rows.length - 1];
      if (last) last.querySelector('input').focus();
    });
    $('backupBtn').addEventListener('click', backup);
    $('restoreInput').addEventListener('change', restore);
    $('eraseAll').addEventListener('click', () => {
      if (!confirm('Erase ALL workouts, calories, weights, programs and settings on this phone? This cannot be undone.')) return;
      if (!confirm('Really erase everything? Make a backup first if you are unsure.')) return;
      data = freshData();
      editingProgramId = null;
      save();
      renderAll();
    });
  }

  /* ---------- Backup / restore ---------- */
  async function backup() {
    const name = 'workout-calendar-backup-' + todayStr() + '.json';
    const json = JSON.stringify(Object.assign({ app: 'Workout Calendar', exportedAt: todayStr() }, data), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    let done = false;
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Workout Calendar backup' });
        done = true;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // user closed the share sheet
    }
    if (!done) {
      try {
        const url = URL.createObjectURL(blob);
        const a = el('a', { href: url, download: name });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        done = true;
      } catch (e) {
        alert('Could not create the backup file.');
      }
    }
    if (done) {
      data.settings.lastBackup = todayStr();
      save(true);
      toast('Backup saved 💾');
      renderSettings();
    }
  }
  function restore(ev) {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try { parsed = JSON.parse(reader.result); } catch (e) { alert('That file is not a valid backup.'); return; }
      if (!parsed || typeof parsed.entries !== 'object') { alert('That file is not a Workout Calendar backup.'); return; }
      const n = Object.keys(parsed.entries).length;
      if (!confirm('Replace all data on this phone with this backup (' + n + ' logged days)?')) return;
      data = normalize(parsed);
      editingProgramId = null;
      if (save(true)) toast('Backup restored ✅', 2000);
      renderAll();
    };
    reader.onerror = () => alert('Could not read that file.');
    reader.readAsText(file);
  }

  /* ---------- Service worker + update banner ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    let reloading = false;
    let userAsked = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!userAsked || reloading) return;
      reloading = true;
      location.reload();
    });
    const showUpdate = (worker) => {
      $('updateBanner').hidden = false;
      $('updateBtn').onclick = () => {
        userAsked = true;
        $('updateBtn').textContent = 'Updating…';
        worker.postMessage('SKIP_WAITING');
      };
    };
    navigator.serviceWorker.register('sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
  }

  /* ---------- Boot ---------- */
  function renderAll() {
    applyTheme();
    renderThemePicker();
    renderHero();
    renderStats();
    renderGoal();
    renderBody();
    renderCalendar();
    renderDay();
    renderSettings();
  }
  function init() {
    storageOK = testStorage();
    if (!storageOK) $('storageBanner').hidden = false;
    data = load();

    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    } catch (e) { /* ignore */ }

    const t = new Date();
    viewYear = t.getFullYear();
    viewMonth = t.getMonth();
    $('versionLabel').textContent = APP_VERSION;

    $('prevMonth').addEventListener('click', () => {
      const d = new Date(viewYear, viewMonth - 1, 1);
      viewYear = d.getFullYear(); viewMonth = d.getMonth();
      renderCalendar();
    });
    $('nextMonth').addEventListener('click', () => {
      const d = new Date(viewYear, viewMonth + 1, 1);
      viewYear = d.getFullYear(); viewMonth = d.getMonth();
      renderCalendar();
    });
    $('todayBtn').addEventListener('click', () => selectDate(todayStr(), false));
    $('openSettings').addEventListener('click', () => openSettings());
    $('closeSettings').addEventListener('click', closeSettings);
    $('privacyBackupLink').addEventListener('click', (ev) => openSettings(ev, 'backup'));
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('settings').hidden) closeSettings(); });

    bindDayFields();
    bindSettings();
    bindBody();
    renderAll();
    registerSW();

    // If the app stays open past midnight, keep "today" correct.
    let lastToday = todayStr();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (todayStr() !== lastToday) { lastToday = todayStr(); renderAll(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
