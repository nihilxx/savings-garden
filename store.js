// QuietMoneyClub · 2027 Savings Bingo — app state logic.
// Pure functions, no DOM. All money maths goes through engine.js (buildAmounts, summarize,
// tightWeekTarget, LINES). Loaded as a classic script in the browser (global QMCStore)
// and with require() in Node for tests.
(function (root) {
  'use strict';

  var E = (typeof module !== 'undefined' && module.exports && typeof require === 'function')
    ? require('./engine.js')
    : { buildAmounts: buildAmounts, summarize: summarize, tightWeekTarget: tightWeekTarget, LINES: LINES, MIN_GOAL: MIN_GOAL, MAX_GOAL: MAX_GOAL, PACES: PACES };

  var SCHEMA = 1;
  var STORAGE_KEY = 'qmc-savings-bingo-2027';
  var CURRENCIES = ['$', '£', '€', 'C$', 'A$'];
  var THEMES = ['sage', 'clay', 'sky'];
  var PACE_KEYS = ['steady', 'micro', 'front'];
  var FREE = 12;

  // ---------- players ----------
  function cleanRewards(r) {
    var out = [];
    for (var i = 0; i < 6; i++) {
      var s = r && typeof r[i] === 'string' ? r[i] : '';
      out.push(s.replace(/\s+/g, ' ').trim().slice(0, 80));
    }
    return out;
  }

  function clampGoal(g) {
    var n = Math.round(Number(g));
    if (!isFinite(n) || n < E.MIN_GOAL || n > E.MAX_GOAL) return null;
    return n;
  }

  function newPlayer(opts) {
    opts = opts || {};
    var goal = clampGoal(opts.goal);
    if (goal === null) throw new Error('Goal must be a whole amount from ' + E.MIN_GOAL + ' to ' + E.MAX_GOAL + '.');
    var state = [];
    for (var i = 0; i < 25; i++) state.push(i === FREE ? 2 : 0);
    return {
      name: String(opts.name || '').trim().slice(0, 24),
      goal: goal,
      pace: PACE_KEYS.indexOf(opts.pace) >= 0 ? opts.pace : 'steady',
      rewards: cleanRewards(opts.rewards),
      state: state,
      log: [],
      started: typeof opts.now === 'number' ? opts.now : Date.now(),
    };
  }

  function newAppState(firstPlayer, opts) {
    opts = opts || {};
    return {
      v: SCHEMA,
      theme: THEMES.indexOf(opts.theme) >= 0 ? opts.theme : 'sage',
      currency: CURRENCIES.indexOf(opts.currency) >= 0 ? opts.currency : '$',
      duo: false,
      active: 0,
      a2hsDismissed: false,
      players: [firstPlayer],
    };
  }

  // ---------- amounts + summary ----------
  var amountCache = {};
  function amountsFor(p) {
    var key = p.goal + ':' + p.pace;
    if (!amountCache[key]) amountCache[key] = E.buildAmounts(p.goal, p.pace);
    return amountCache[key];
  }

  function isDone(p, i) { return i === FREE || p.state[i] === 2; }

  function completedLines(p) {
    var out = [];
    E.LINES.forEach(function (L, k) { if (L.every(function (i) { return isDone(p, i); })) out.push(k); });
    return out;
  }

  // Week number counted in Monday-start weeks since 1970 (same boundaries as ISO weeks,
  // without year-rollover maths). Uses the phone's local calendar day.
  function weekIndex(t) {
    var d = new Date(t);
    var day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); // 0 = Thu 1 Jan 1970
    return Math.floor((day + 3) / 7);
  }

  function streakInfo(log, now) {
    var weeks = {};
    (log || []).forEach(function (e) { weeks[weekIndex(e.t)] = true; });
    var cur = weekIndex(now);
    var thisWeek = !!weeks[cur];
    var w = thisWeek ? cur : cur - 1;
    var n = 0;
    while (weeks[w]) { n++; w--; }
    return { weeks: n, savedThisWeek: thisWeek };
  }

  function summary(p, now) {
    var grid = amountsFor(p).grid;
    var s = E.summarize(grid, p.state);
    var st = streakInfo(p.log, typeof now === 'number' ? now : Date.now());
    s.grid = grid;
    s.lines = completedLines(p);
    s.streak = st.weeks;
    s.savedThisWeek = st.savedThisWeek;
    s.halves = p.state.filter(function (x, i) { return i !== FREE && x === 1; }).length;
    return s;
  }

  // ---------- actions (mutate the player, return what changed) ----------
  function diffLines(before, after) {
    return after.filter(function (k) { return before.indexOf(k) < 0; });
  }

  function markDone(p, i, now) {
    if (i === FREE || i < 0 || i > 24 || p.state[i] === 2) return { changed: false, newLines: [] };
    var before = completedLines(p);
    var from = p.state[i];
    p.state[i] = 2;
    p.log.push({ i: i, k: 2, t: typeof now === 'number' ? now : Date.now() });
    return { changed: true, from: from, newLines: diffLines(before, completedLines(p)) };
  }

  // Tight week: smallest open square becomes half-saved. Goal maths never changes.
  function tightWeek(p, now) {
    var i = E.tightWeekTarget(amountsFor(p).grid, p.state);
    if (i < 0) return { changed: false, index: -1 };
    p.state[i] = 1;
    p.log.push({ i: i, k: 1, t: typeof now === 'number' ? now : Date.now() });
    return { changed: true, index: i };
  }

  // Undo the most recent step on one square (done -> half if it was half first, else open).
  function undo(p, i) {
    if (i === FREE || p.state[i] === 0) return { changed: false };
    var last = -1;
    for (var k = p.log.length - 1; k >= 0; k--) if (p.log[k].i === i) { last = k; break; }
    if (last >= 0) p.log.splice(last, 1);
    var prev = 0;
    for (var j = p.log.length - 1; j >= 0; j--) if (p.log[j].i === i) { prev = p.log[j].k; break; }
    p.state[i] = prev === 1 ? 1 : 0;
    // If the log had no record (e.g. imported data), just open it.
    return { changed: true, to: p.state[i] };
  }

  function lastSaveTime(p, i) {
    for (var k = p.log.length - 1; k >= 0; k--) if (p.log[k].i === i) return p.log[k].t;
    return null;
  }

  function changeGoal(p, goal, pace) {
    var g = clampGoal(goal);
    if (g === null) throw new Error('Goal must be a whole amount from ' + E.MIN_GOAL + ' to ' + E.MAX_GOAL + '.');
    p.goal = g;
    if (PACE_KEYS.indexOf(pace) >= 0) p.pace = pace;
    return p;
  }

  function leaderboard(app, now) {
    return app.players.map(function (p, idx) {
      var s = summary(p, now);
      return { idx: idx, name: p.name, pct: s.pct, bingos: s.bingos, saved: s.saved, goal: s.goal, streak: s.streak };
    });
  }

  // ---------- money formatting ----------
  function group(n) {
    var neg = n < 0; n = Math.abs(n);
    var int = Math.floor(n + 1e-9);
    var cents = Math.round((n - int) * 100);
    if (cents === 100) { int += 1; cents = 0; }
    var s = String(int).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (cents) s += '.' + (cents < 10 ? '0' : '') + cents;
    return (neg ? '-' : '') + s;
  }
  function money(n, cur) { return (n < 0 ? '-' : '') + (cur || '$') + group(Math.abs(n)); }

  // Short label for a square: full amount when it fits, else "12.5k".
  function cellLabel(n, cur) {
    var full = money(n, cur);
    if (full.length <= 7) return full;
    var k = n / 1000;
    var s = (k >= 100 ? Math.round(k) : Math.round(k * 10) / 10).toString();
    return (cur || '$') + s + 'k';
  }

  // ---------- persistence ----------
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }

  function validatePlayer(p, idx) {
    if (!isObj(p)) throw new Error('Player ' + (idx + 1) + ' is missing.');
    var goal = clampGoal(p.goal);
    if (goal === null) throw new Error('Player ' + (idx + 1) + ' has an invalid goal.');
    if (!Array.isArray(p.state) || p.state.length !== 25) throw new Error('Player ' + (idx + 1) + ' board is incomplete.');
    var state = p.state.map(function (x, i) { return i === FREE ? 2 : (x === 1 || x === 2 ? x : 0); });
    var log = Array.isArray(p.log) ? p.log.filter(function (e) {
      return isObj(e) && Number.isInteger(e.i) && e.i >= 0 && e.i < 25 && e.i !== FREE && (e.k === 1 || e.k === 2) && typeof e.t === 'number' && isFinite(e.t);
    }).map(function (e) { return { i: e.i, k: e.k, t: e.t }; }) : [];
    return {
      name: typeof p.name === 'string' ? p.name.trim().slice(0, 24) : '',
      goal: goal,
      pace: PACE_KEYS.indexOf(p.pace) >= 0 ? p.pace : 'steady',
      rewards: cleanRewards(p.rewards),
      state: state,
      log: log,
      started: typeof p.started === 'number' && isFinite(p.started) ? p.started : Date.now(),
    };
  }

  function migrate(o) {
    // v1 is the first schema. Future versions upgrade here, step by step.
    if (o.v === undefined) o.v = 1;
    if (typeof o.v !== 'number' || o.v > SCHEMA) throw new Error('This data comes from a newer version of the app.');
    return o;
  }

  function validate(o) {
    if (!isObj(o)) throw new Error('Not a savings garden.');
    o = migrate(o);
    if (!Array.isArray(o.players) || o.players.length < 1 || o.players.length > 2) throw new Error('No garden found in this data.');
    var players = o.players.map(validatePlayer);
    var duo = !!o.duo && players.length === 2;
    var active = duo && o.active === 1 ? 1 : 0;
    return {
      v: SCHEMA,
      theme: THEMES.indexOf(o.theme) >= 0 ? o.theme : 'sage',
      currency: CURRENCIES.indexOf(o.currency) >= 0 ? o.currency : '$',
      duo: duo,
      active: active,
      a2hsDismissed: !!o.a2hsDismissed,
      players: players,
    };
  }

  // text from storage -> {ok, state|null} ; never throws
  function parseStored(text) {
    if (text === null || text === undefined || text === '') return { ok: true, state: null };
    try {
      return { ok: true, state: validate(JSON.parse(text)) };
    } catch (e) {
      var msg = e instanceof SyntaxError || !(e && e.message) ? 'The saved data on this phone is damaged.' : e.message;
      return { ok: false, reason: msg };
    }
  }

  function serialize(app) { return JSON.stringify(app); }

  function exportBackup(app, now) {
    return JSON.stringify({ app: 'quietmoneyclub-savings-bingo-2027', v: SCHEMA, exportedAt: new Date(typeof now === 'number' ? now : Date.now()).toISOString(), data: app }, null, 2);
  }

  function importBackup(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('That file isn’t a backup from this app.'); }
    if (isObj(o) && isObj(o.data)) {
      return { state: validate(o.data), exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt : null };
    }
    return { state: validate(o), exportedAt: null };
  }

  var api = {
    SCHEMA: SCHEMA, STORAGE_KEY: STORAGE_KEY, CURRENCIES: CURRENCIES, THEMES: THEMES, PACE_KEYS: PACE_KEYS, FREE: FREE,
    LINES: E.LINES, MIN_GOAL: E.MIN_GOAL, MAX_GOAL: E.MAX_GOAL,
    newPlayer: newPlayer, newAppState: newAppState, amountsFor: amountsFor, summary: summary, completedLines: completedLines,
    isDone: isDone, weekIndex: weekIndex, streakInfo: streakInfo, markDone: markDone, tightWeek: tightWeek, undo: undo,
    lastSaveTime: lastSaveTime, changeGoal: changeGoal, leaderboard: leaderboard, clampGoal: clampGoal,
    money: money, cellLabel: cellLabel, group: group,
    validate: validate, parseStored: parseStored, serialize: serialize, exportBackup: exportBackup, importBackup: importBackup,
    buildAmounts: E.buildAmounts,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.QMCStore = api;
})(typeof self !== 'undefined' ? self : this);
