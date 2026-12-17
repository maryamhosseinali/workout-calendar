/* Workout Calendar – offline-first, data stays in this browser's localStorage. */
(function () {
  'use strict';

  const APP_VERSION = 'v1.0.0'; // keep in step with VERSION in sw.js
  const KEY = 'workoutCalendarV1';
  const WORKOUT_TYPES = ['A', 'B', 'C', 'custom'];
  const TYPE_LABEL = { A: 'Day A', B: 'Day B', C: 'Day C', custom: 'Custom', rest: 'Rest' };
  const WEEKDAYS = [ // Monday first; value is Date#getDay()
    [1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']
  ];

  /* ---------- Defaults (generic: no personal numbers here) ---------- */
  function ex(name, desc, sets, reps) { return { name, desc, sets, reps, kg: null }; }
  function defaultSettings() {
    return {
      startWeight: null,
      goalWeight: null,
      schedule: { 1: 'A', 3: 'B', 5: 'C' },
      plans: {
        A: [
          ex('Squat', 'Feet shoulder-width, sit back and down, chest up.', 3, '8'),
          ex('Bench press', 'Lower the bar to mid-chest, press up.', 3, '8'),
          ex('Bent-over row', 'Hinge at hips, pull the bar to your belly.', 3, '10'),
          ex('Plank', 'Straight line from head to heels.', 3, '30s')
        ],
        B: [
          ex('Deadlift', 'Flat back, push the floor away, stand tall.', 3, '5'),
          ex('Overhead press', 'Brace your core, press straight overhead.', 3, '8'),
          ex('Lat pulldown', 'Pull the bar to your upper chest.', 3, '10'),
          ex('Walking lunges', 'Long steps, back knee towards the floor.', 3, '10 / leg')
        ],
        C: [
          ex('Leg press', 'Lower until knees are at about 90°.', 3, '10'),
          ex('Incline dumbbell press', 'Bench at about 30°, press up and together.', 3, '10'),
          ex('Seated cable row', 'Sit tall, pull handles to your ribs.', 3, '12'),
          ex('Bicycle crunch', 'Slow and controlled, elbow to opposite knee.', 3, '15 / side')
        ]
      },
      lastBackup: null
    };
  }
  function freshData() { return { entries: {}, settings: defaultSettings() }; }

  /* ---------- Local dates (never toISOString) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const todayStr = () => ymd(new Date());
  function weekRange(ref) { // Monday..Sunday containing ref
    const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - ((ref.getDay() + 6) % 7));
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return [ymd(start), ymd(end)];
  }

  /* ---------- Storage (every call wrapped in try/catch) ---------- */
  let storageOK = true;
  function testStorage() {
    try {
      localStorage.setItem('__wc_test', '1');
      localStorage.removeItem('__wc_test');
      return true;
    } catch (e) { return false; }
  }
  function normalize(raw) {
    const base = freshData();
    if (!raw || typeof raw !== 'object') return base;
    const entries = raw.entries && typeof raw.entries === 'object' ? raw.entries : {};
    const s = Object.assign(base.settings, raw.settings || {});
    s.plans = Object.assign(defaultSettings().plans, (raw.settings && raw.settings.plans) || {});
    s.schedule = (raw.settings && raw.settings.schedule) || base.settings.schedule;
    const clean = {};
    Object.keys(entries).forEach((k) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
      const e = entries[k] || {};
      clean[k] = {
        type: e.type || '',
        exercises: Array.isArray(e.exercises) ? e.exercises : [],
        calIn: numOrNull(e.calIn),
        calOut: numOrNull(e.calOut),
        weight: numOrNull(e.weight),
        notes: typeof e.notes === 'string' ? e.notes : ''
      };
    });
    return { entries: clean, settings: s };
  }
  function load() {
    try {
      const txt = localStorage.getItem(KEY);
      return txt ? normalize(JSON.parse(txt)) : freshData();
    } catch (e) {
      return freshData();
    }
  }
  function save() {
    if (!storageOK) { flashSaved(false); return false; }
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      flashSaved(true);
      return true;
    } catch (e) {
      flashSaved(false);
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
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach((c) => c && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  }
  const fmtKg = (n) => (Math.round(n * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const fmtInt = (n) => Math.round(n).toLocaleString();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isWorkout = (e) => !!e && WORKOUT_TYPES.includes(e.type);

  function getEntry(date) { return data.entries[date]; }
  function ensureEntry(date) {
    if (!data.entries[date]) {
      data.entries[date] = { type: '', exercises: [], calIn: null, calOut: null, weight: null, notes: '' };
    }
    return data.entries[date];
  }
  function pruneEntry(date) {
    const e = data.entries[date];
    if (e && !e.type && !e.exercises.length && e.calIn == null && e.calOut == null && e.weight == null && !e.notes.trim()) {
      delete data.entries[date];
    }
  }

  let savedTimer;
  function flashSaved(ok) {
    const m = $('savedMsg');
    if (!m) return;
    m.textContent = ok ? 'Saved ✓' : 'Not saved – storage unavailable';
    clearTimeout(savedTimer);
    if (ok) savedTimer = setTimeout(() => { m.textContent = ''; }, 1500);
  }

  /* ---------- State ---------- */
  let data = freshData();
  let selected = todayStr();
  let viewYear, viewMonth;
  let planTab = 'A';

  /* ---------- Stats ---------- */
  function renderStats() {
    const [ws, we] = weekRange(new Date());
    let week = 0, total = 0, calIn = 0, calOut = 0;
    Object.keys(data.entries).forEach((d) => {
      const e = data.entries[d];
      if (isWorkout(e)) total++;
      if (d >= ws && d <= we) {
        if (isWorkout(e)) week++;
        calIn += e.calIn || 0;
        calOut += e.calOut || 0;
      }
    });
    $('statWeek').textContent = week;
    $('statTotal').textContent = total;
    $('statCalIn').textContent = fmtInt(calIn);
    $('statCalOut').textContent = fmtInt(calOut);
  }

  /* ---------- Goal ---------- */
  function latestWeight() {
    const days = Object.keys(data.entries).sort();
    for (let i = days.length - 1; i >= 0; i--) {
      const w = data.entries[days[i]].weight;
      if (w != null) return { w, date: days[i] };
    }
    return null;
  }
  function renderGoal() {
    const card = $('goalCard');
    card.textContent = '';
    const { startWeight: start, goalWeight: goal } = data.settings;
    card.appendChild(el('h2', { text: 'Weight goal' }));
    if (start == null || goal == null || start === goal) {
      card.appendChild(el('p', { class: 'muted' }, [
        el('a', { href: '#settings', text: 'Set your goal in Settings' })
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

    card.appendChild(el('p', {
      text: 'Now ' + fmtKg(now) + ' kg · ' + fmtKg(Math.max(0, done)) + ' of ' + fmtKg(totalDelta) + ' kg ' + verb
    }));
    const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(pct)) }, [
      el('span', { style: 'width:' + pct.toFixed(1) + '%' })
    ]);
    card.appendChild(bar);
    card.appendChild(el('div', { class: 'bar-ends' }, [
      el('span', { text: 'Start ' + fmtKg(start) + ' kg' }),
      el('span', { text: 'Goal ' + fmtKg(goal) + ' kg' })
    ]));
    if (reached) {
      card.appendChild(el('p', { class: 'congrats', text: '🎉 Congratulations – you reached your goal!' }));
    } else {
      card.appendChild(el('p', { text: fmtKg(Math.abs(now - goal)) + ' kg to go' }));
    }
    if (!latest) card.appendChild(el('p', { class: 'muted', text: 'Log your weight on a day to update this.' }));
  }

  /* ---------- Calendar ---------- */
  function plannedFor(dateStr) {
    const p = data.settings.schedule[parseYmd(dateStr).getDay()];
    return p === 'A' || p === 'B' || p === 'C' ? p : '';
  }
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
      let letter = '', planCls = 'plan';
      if (e && e.type) {
        if (e.type === 'custom') letter = '★';
        else if (e.type === 'rest') { letter = '–'; planCls += ' rest'; }
        else letter = e.type;
      } else {
        letter = plannedFor(key);
        if (letter) planCls += ' planned';
      }
      const cls = ['day-cell'];
      if (d.getMonth() !== viewMonth) cls.push('other');
      if (key === today) cls.push('today');
      if (key === selected) cls.push('selected');
      const dots = el('span', { class: 'dots' });
      if (isWorkout(e)) dots.appendChild(el('i', { class: 'dot dot-w' }));
      if (e && (e.calIn != null || e.calOut != null)) dots.appendChild(el('i', { class: 'dot dot-c' }));
      const label = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) +
        (e && e.type ? ', ' + TYPE_LABEL[e.type] : letter ? ', planned Day ' + letter : '');
      grid.appendChild(el('button', {
        type: 'button', class: cls.join(' '), 'aria-label': label,
        'aria-pressed': key === selected ? 'true' : 'false',
        onclick: () => selectDate(key, true)
      }, [
        el('span', { class: 'num', text: String(d.getDate()) }),
        el('span', { class: planCls, text: letter }),
        dots
      ]));
    }
  }
  function selectDate(key, scroll) {
    selected = key;
    const d = parseYmd(key);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    renderCalendar();
    renderDay();
    if (scroll) $('dayPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Exercise rows (shared by day panel and plan editor) ---------- */
  function exerciseRow(item, opts) {
    const onChange = (field, parse) => (ev) => {
      item[field] = parse ? numOrNull(ev.target.value) : ev.target.value;
      opts.onChange();
    };
    const nameInput = el('input', {
      type: 'text', value: item.name || '', placeholder: 'Exercise name', 'aria-label': 'Exercise name',
      autocomplete: 'off', oninput: onChange('name')
    });
    const row = el('div', { class: 'ex' }, [
      el('label', { class: 'ex-name' }, ['Exercise', nameInput]),
      el('label', { class: 'ex-desc' }, ['Description',
        el('input', { type: 'text', value: item.desc || '', placeholder: 'How to do it (optional)', oninput: onChange('desc') })]),
      el('label', null, ['Sets',
        el('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: item.sets ?? '', oninput: onChange('sets', true) })]),
      el('label', null, ['Reps',
        el('input', { type: 'text', inputmode: 'text', value: item.reps ?? '', placeholder: 'e.g. 10', oninput: onChange('reps') })]),
      el('label', null, ['kg',
        el('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.5', value: item.kg ?? '', placeholder: '–', oninput: onChange('kg', true) })])
    ]);
    if (opts.removable) {
      row.appendChild(el('div', { class: 'ex-actions' }, [
        el('button', { type: 'button', class: 'btn danger-ghost remove', text: 'Remove', onclick: opts.onRemove })
      ]));
    }
    return { row, nameInput };
  }

  /* ---------- Day panel ---------- */
  function hasUserExerciseData(e) {
    return e && e.exercises.some((x) => x.name || x.kg != null || x.sets != null || x.reps);
  }
  function setType(type) {
    const e = ensureEntry(selected);
    if (e.type === type) return;
    const willReplace = type !== e.type && hasUserExerciseData(e);
    if (willReplace && !confirm('Switch to ' + TYPE_LABEL[type] + '? This replaces the exercises on this day.')) return;
    e.type = type;
    if (type === 'A' || type === 'B' || type === 'C') {
      e.exercises = clone(data.settings.plans[type] || []).map((x) => Object.assign(x, { added: false }));
    } else if (type === 'custom') {
      e.exercises = [{ name: '', desc: '', sets: null, reps: '', kg: null, added: false }];
    } else {
      e.exercises = [];
    }
    save();
    renderDay();
    renderCalendar();
    renderStats();
    if (type === 'custom') {
      const first = $('exerciseList').querySelector('input');
      if (first) first.focus();
    }
  }
  function renderExercises() {
    const list = $('exerciseList');
    list.textContent = '';
    const e = getEntry(selected);
    const type = e ? e.type : '';
    const canAdd = WORKOUT_TYPES.includes(type);
    $('addExercise').hidden = !canAdd;
    if (!e || !canAdd) return;
    e.exercises.forEach((item, i) => {
      const { row } = exerciseRow(item, {
        removable: !!item.added,
        onChange: () => save(),
        onRemove: () => { e.exercises.splice(i, 1); save(); renderExercises(); }
      });
      list.appendChild(row);
    });
  }
  function renderDay() {
    const d = parseYmd(selected);
    $('dayTitle').textContent = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
      (selected === todayStr() ? ' · Today' : '');
    const e = getEntry(selected);
    const type = e ? e.type : '';
    $('typeBtns').querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.type === type ? 'true' : 'false');
    });
    const planned = plannedFor(selected);
    $('plannedHint').textContent = !type && planned
      ? 'Planned: Day ' + planned + '. Tap Day ' + planned + ' to load its exercises.'
      : type === 'rest' ? 'Rest day. Recovery counts too.' : '';
    renderExercises();
    $('calIn').value = e && e.calIn != null ? e.calIn : '';
    $('calOut').value = e && e.calOut != null ? e.calOut : '';
    $('weight').value = e && e.weight != null ? e.weight : '';
    $('notes').value = e ? e.notes : '';
    $('savedMsg').textContent = '';
  }
  function bindDayFields() {
    $('typeBtns').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-type]');
      if (b) setType(b.dataset.type);
    });
    $('addExercise').addEventListener('click', () => {
      const e = ensureEntry(selected);
      e.exercises.push({ name: '', desc: '', sets: null, reps: '', kg: null, added: true });
      save();
      renderExercises();
      const inputs = $('exerciseList').querySelectorAll('.ex');
      const last = inputs[inputs.length - 1];
      if (last) last.querySelector('input').focus();
    });
    [['calIn', true], ['calOut', true], ['weight', true], ['notes', false]].forEach(([id, isNum]) => {
      $(id).addEventListener('input', (ev) => {
        const e = ensureEntry(selected);
        e[id] = isNum ? numOrNull(ev.target.value) : ev.target.value;
        pruneEntry(selected);
        save();
        renderStats();
        renderCalendar();
        if (id === 'weight') renderGoal();
      });
    });
    $('clearDay').addEventListener('click', () => {
      if (!getEntry(selected)) return;
      if (!confirm('Clear everything logged on this day?')) return;
      delete data.entries[selected];
      save();
      renderAll();
    });
  }

  /* ---------- Settings ---------- */
  function renderSchedule() {
    const box = $('schedule');
    box.textContent = '';
    WEEKDAYS.forEach(([dow, name]) => {
      const sel = el('select', {
        'aria-label': name + ' plan',
        onchange: (ev) => {
          if (ev.target.value) data.settings.schedule[dow] = ev.target.value;
          else delete data.settings.schedule[dow];
          save();
          renderCalendar();
          renderDay();
        }
      }, ['', 'A', 'B', 'C'].map((v) => el('option', { value: v, text: v ? 'Day ' + v : '—' })));
      sel.value = data.settings.schedule[dow] || '';
      box.appendChild(el('label', null, [name, sel]));
    });
  }
  function renderPlanEditor() {
    $('planTabs').querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-selected', b.dataset.plan === planTab ? 'true' : 'false');
      b.setAttribute('role', 'tab');
    });
    const list = $('planEditor');
    list.textContent = '';
    const plan = data.settings.plans[planTab] = data.settings.plans[planTab] || [];
    if (!plan.length) list.appendChild(el('p', { class: 'hint', text: 'No exercises in this plan yet.' }));
    plan.forEach((item, i) => {
      const { row } = exerciseRow(item, {
        removable: true,
        onChange: () => save(),
        onRemove: () => { plan.splice(i, 1); save(); renderPlanEditor(); }
      });
      list.appendChild(row);
    });
  }
  function renderSettings() {
    const s = data.settings;
    $('startWeight').value = s.startWeight != null ? s.startWeight : '';
    $('goalWeight').value = s.goalWeight != null ? s.goalWeight : '';
    renderSchedule();
    renderPlanEditor();
    $('lastBackup').textContent = s.lastBackup ? 'Last backup: ' + parseYmd(s.lastBackup).toLocaleDateString() : 'No backup yet.';
  }
  function bindSettings() {
    ['startWeight', 'goalWeight'].forEach((id) => {
      $(id).addEventListener('input', (ev) => {
        data.settings[id] = numOrNull(ev.target.value);
        save();
        renderGoal();
      });
    });
    $('planTabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-plan]');
      if (!b) return;
      planTab = b.dataset.plan;
      renderPlanEditor();
    });
    $('addPlanExercise').addEventListener('click', () => {
      data.settings.plans[planTab].push({ name: '', desc: '', sets: 3, reps: '10', kg: null });
      save();
      renderPlanEditor();
      const rows = $('planEditor').querySelectorAll('.ex');
      const last = rows[rows.length - 1];
      if (last) last.querySelector('input').focus();
    });
    $('backupBtn').addEventListener('click', backup);
    $('restoreInput').addEventListener('change', restore);
    $('eraseAll').addEventListener('click', () => {
      if (!confirm('Erase ALL workouts, calories, weights and settings on this phone? This cannot be undone.')) return;
      if (!confirm('Really erase everything? Make a backup first if you are unsure.')) return;
      data = freshData();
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
      save();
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
      if (!confirm('Replace all data on this phone with this backup (' + n + ' days)?')) return;
      data = normalize(parsed);
      if (save()) alert('Backup restored.');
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
      const banner = $('updateBanner');
      banner.hidden = false;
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
    renderStats();
    renderGoal();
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

    bindDayFields();
    bindSettings();
    renderAll();
    registerSW();

    // If the app stays open past midnight, keep "today" correct.
    let lastToday = todayStr();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (todayStr() !== lastToday) { lastToday = todayStr(); renderStats(); renderCalendar(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
