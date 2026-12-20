// QuietMoneyClub · 2027 Savings Bingo — phone app (PWA). No network calls, no tracking.
(function () {
  'use strict';
  var St = window.QMCStore, Art = window.QMCArt;
  var root = document.getElementById('app');
  var sheet = document.getElementById('sheet');
  var toastEl = document.getElementById('toast');
  var fileIn = document.getElementById('file-in');
  var reduceMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var app = null;            // persisted state (see store.js)
  var ui = { view: 'board', setup: null };
  var deferredPrompt = null; // Android install prompt

  // ---------- environment ----------
  var ua = navigator.userAgent || '';
  var env = {
    android: /Android/i.test(ua),
  };
  env.ios = !env.android && (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  env.ipad = env.ios && !/iPhone|iPod/.test(ua);
  env.iosSafari = env.ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/i.test(ua);
  env.mobile = env.ios || env.android;
  env.standalone = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cur() { return app ? app.currency : (ui.setup ? ui.setup.currency : '$'); }
  function money(n, c) { return St.money(n, c || cur()); }
  function player() { return app.players[app.duo ? app.active : 0]; }
  function pname(p, idx) { return p.name || (idx === 0 ? 'You' : 'Partner'); }
  function possessive(n) { return /s$/i.test(n) ? n + '’' : n + '’s'; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function fmtDate(t) { try { return new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); } catch (e) { return ''; } }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function digits(s) { return String(s || '').replace(/[^\d]/g, '').replace(/^0+(?=\d)/, ''); }
  function grouped(s) { s = digits(s); return s ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : ''; }
  var PACE = {
    steady: { t: 'Steady', d: 'Even steps. No square feels scary.' },
    micro: { t: 'Micro-steps', d: 'Lots of tiny wins, a few bigger squares.' },
    front: { t: 'Front-loaded', d: 'A few big squares for a bonus or tax refund.' },
  };
  var REWARD_LABELS = ['1st bingo', '2nd bingo', '3rd bingo', '4th bingo', '5th bingo', 'Full garden'];
  var REWARD_EXAMPLES = ['Fancy coffee, no guilt', 'A new paperback', 'Takeout night in', 'Fresh flowers for the table', 'A movie at the cinema', 'A slow weekend away'];
  var THEME_NAMES = { sage: 'Sage & Oat', clay: 'Clay & Sand', sky: 'Sky & Linen' };
  var SAVE_LINES = ['Nice. One more seed planted.', 'Planted. Quiet progress counts.', 'Another seed in the ground.', 'Done. Your garden grew a little today.', 'Good. That one’s growing now.'];

  var ICON = {
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
    share: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11M8 7.2l4-3.7 4 3.7"/><path d="M8.5 10.5H7a1.5 1.5 0 0 0-1.5 1.5v6.5A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5h-1.5"/></svg>',
    cup: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 10h11v4.5A4.5 4.5 0 0 1 11.5 19h-2A4.5 4.5 0 0 1 5 14.5V10Z"/><path d="M16 11.5h1.2a2.3 2.3 0 0 1 0 4.6H16"/><path d="M9 3.8c-.8 1 .8 1.8 0 3M12.2 3.8c-.8 1 .8 1.8 0 3"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>',
  };

  // ---------- toast ----------
  var toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
  }

  // ---------- persistence ----------
  function persist() {
    try { localStorage.setItem(St.STORAGE_KEY, St.serialize(app)); return true; }
    catch (e) { toast('Couldn’t save on this phone. Save a backup file in Settings.'); return false; }
  }

  function applyTheme(theme) {
    var t = theme || (app && app.theme) || 'sage';
    document.documentElement.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', cssVar('--paper') || '#FAF6EF');
  }

  // ---------- sheets ----------
  var sheetActions = {};
  function openSheet(html, actions, onOpen) {
    sheetActions = actions || {};
    sheet.innerHTML = '<div class="sheet-inner"><div class="sheet-grip" aria-hidden="true"></div>' + html + '</div>';
    if (!sheet.open) {
      if (typeof sheet.showModal === 'function') sheet.showModal(); else sheet.setAttribute('open', '');
    }
    var inner = sheet.querySelector('.sheet-inner'); if (inner) inner.scrollTop = 0;
    if (onOpen) onOpen(sheet);
  }
  function closeSheet() { if (sheet.open) { if (typeof sheet.close === 'function') sheet.close(); else sheet.removeAttribute('open'); } }
  sheet.addEventListener('click', function (e) {
    if (e.target === sheet) { closeSheet(); return; }
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (sheetActions[a]) sheetActions[a](b, e);
    else if (a === 'close') closeSheet();
  });
  sheet.addEventListener('close', function () { if (!sheet.open) { sheet.innerHTML = ''; sheetActions = {}; } });

  // ---------- views ----------
  function show(view) {
    ui.view = view;
    closeSheet();
    if (view === 'board') renderBoard();
    else if (view === 'settings') renderSettings();
    else if (view === 'setup') renderSetup();
    window.scrollTo(0, 0);
  }

  // ============ SETUP ============
  function startSetup() {
    ui.setup = { step: 0, goal: 2027, currency: app ? app.currency : '$', pace: 'steady', rewards: ['', '', '', '', '', ''] };
    show('setup');
  }

  function stepBar(n) {
    return '<span class="steps" aria-label="Step ' + n + ' of 3">Step ' + n + ' of 3 <i class="on"></i><i class="' + (n > 1 ? 'on' : '') + '"></i><i class="' + (n > 2 ? 'on' : '') + '"></i></span>';
  }

  function paceChoices(goal, selected, c) {
    return St.PACE_KEYS.map(function (k) {
      var by = null;
      try { by = St.buildAmounts(goal, k).byRank; } catch (e) { by = null; }
      return '<label class="choice"><input type="radio" name="pace" value="' + k + '"' + (k === selected ? ' checked' : '') + '>' +
        '<span class="t">' + PACE[k].t + '</span><span class="d">' + PACE[k].d + '</span>' +
        (by ? '<span class="pv num">Squares from ' + St.money(by[0], c) + ' to ' + St.money(by[23], c) + '</span>' : '') + '</label>';
    }).join('');
  }

  function goalField(id, value, c) {
    return '<div class="field"><label for="' + id + '" class="vh">Savings goal</label>' +
      '<div class="money-input"><span aria-hidden="true">' + esc(c) + '</span><input id="' + id + '" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="' + grouped(String(value)) + '" aria-describedby="' + id + '-help"></div>' +
      '<p class="help" id="' + id + '-help">Any whole amount from ' + St.money(St.MIN_GOAL, c) + ' to ' + St.money(St.MAX_GOAL, c) + '.</p>' +
      '<p class="err" id="' + id + '-err" role="alert" hidden></p></div>';
  }
  function bindGoalInput(input) {
    input.addEventListener('input', function () {
      var g = grouped(input.value);
      if (g !== input.value) input.value = g;
    });
  }
  function readGoal(input, errId) {
    var n = St.clampGoal(digits(input.value));
    var err = document.getElementById(errId);
    if (n === null) {
      if (err) { err.hidden = false; err.textContent = 'Pick a whole amount between ' + St.money(St.MIN_GOAL, cur()) + ' and ' + St.money(St.MAX_GOAL, cur()) + '.'; }
      input.focus();
      return null;
    }
    if (err) err.hidden = true;
    return n;
  }

  function renderSetup() {
    var s = ui.setup, c = s.currency, html = '';
    if (s.step === 0) {
      var iosNote = env.ios && !env.standalone()
        ? '<div class="note"><b>On iPhone?</b> Add this to your Home Screen before you start, so your garden lives there and opens like an app. <button class="link" data-act="a2hs">Show me how</button></div>'
        : '';
      html = '<section class="setup welcome">' +
        '<div class="topbar" style="justify-content:center"><span class="wordmark">QuietMoneyClub</span></div>' +
        '<div class="hero-art">' + Art.svg('jar', { cls: 'draw-in', width: 1.5 }) + '</div>' +
        '<h1>2027 Savings Bingo</h1>' +
        '<p class="lead">Save a little. Watch it grow. Every square you save plants a seed in your garden.</p>' +
        '<div class="foot">' + iosNote + '<button class="btn primary block" data-act="next">Start my garden</button>' +
        '<button class="btn quiet" data-act="restore">Restore from a backup file</button></div></section>';
    } else if (s.step === 1) {
      html = '<section class="setup">' +
        '<div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">' + ICON.back + '</button>' + stepBar(1) + '<span style="width:44px"></span></div>' +
        '<h1 id="q1">How much would you like to save in 2027?</h1>' +
        '<div class="body">' + goalField('goal', s.goal, c) +
        '<div class="chips quick" role="group" aria-label="Quick picks">' + [1000, 2027, 5000, 10000].map(function (g) {
          return '<button type="button" class="chip num" data-act="qp" data-v="' + g + '" aria-pressed="' + (g === s.goal) + '">' + St.money(g, c) + '</button>';
        }).join('') + '</div>' +
        '<div class="field"><span class="label" id="cur-l">Currency</span><div class="chips" role="group" aria-labelledby="cur-l">' + St.CURRENCIES.map(function (k) {
          return '<button type="button" class="chip" data-act="cur" data-v="' + esc(k) + '" aria-pressed="' + (k === c) + '">' + esc(k) + '</button>';
        }).join('') + '</div></div>' +
        '</div><div class="foot"><button class="btn primary block" data-act="next">Next</button><p class="hint">You can change this later.</p></div></section>';
    } else if (s.step === 2) {
      html = '<section class="setup">' +
        '<div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">' + ICON.back + '</button>' + stepBar(2) + '<span style="width:44px"></span></div>' +
        '<h1 id="q2">How would you like to pace it?</h1>' +
        '<p class="lead">Your ' + St.money(s.goal, c) + ' is split into 24 squares. The center one is free.</p>' +
        '<div class="body"><div class="choices" role="radiogroup" aria-labelledby="q2">' + paceChoices(s.goal, s.pace, c) + '</div></div>' +
        '<div class="foot"><button class="btn primary block" data-act="next">Next</button></div></section>';
    } else {
      html = '<section class="setup">' +
        '<div class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">' + ICON.back + '</button>' + stepBar(3) + '<span style="width:44px"></span></div>' +
        '<h1 id="q3">A small reward for each bingo</h1>' +
        '<p class="lead">Write anything that feels like a treat. You’ll see it when a line fills up.</p>' +
        '<div class="body"><div class="rewards">' + rewardFields(s.rewards) + '</div></div>' +
        '<div class="foot"><button class="btn primary block" data-act="finish">Plant my garden</button><button class="btn quiet" data-act="skip">Skip for now</button></div></section>';
    }
    root.innerHTML = html;
    var gi = document.getElementById('goal');
    if (gi) {
      bindGoalInput(gi);
      gi.addEventListener('input', function () {
        var v = Number(digits(gi.value));
        root.querySelectorAll('[data-act="qp"]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.v) === v)); });
      });
      gi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); setupNext(); } });
    }
  }

  function rewardFields(vals) {
    return REWARD_LABELS.map(function (l, i) {
      return '<div class="field"><label for="rw' + i + '">' + l + '</label><input class="text-input" id="rw' + i + '" maxlength="80" autocomplete="off" enterkeyhint="next" placeholder="' + esc(REWARD_EXAMPLES[i]) + '" value="' + esc(vals[i] || '') + '"></div>';
    }).join('');
  }
  function readRewards() { return REWARD_LABELS.map(function (_, i) { var el = document.getElementById('rw' + i); return el ? el.value : ''; }); }

  function setupNext() {
    var s = ui.setup;
    if (s.step === 1) {
      var g = readGoal(document.getElementById('goal'), 'goal-err');
      if (g === null) return;
      s.goal = g;
    }
    if (s.step === 2) {
      var r = root.querySelector('input[name="pace"]:checked');
      s.pace = r ? r.value : 'steady';
    }
    s.step = Math.min(3, s.step + 1);
    renderSetup();
    window.scrollTo(0, 0);
    var h = root.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function setupFinish(withRewards) {
    var s = ui.setup;
    if (withRewards) s.rewards = readRewards();
    var p = St.newPlayer({ goal: s.goal, pace: s.pace, rewards: s.rewards });
    if (app && app.players) {
      // restarting: keep look + currency choice
      app = St.newAppState(p, { theme: app.theme, currency: s.currency });
    } else {
      app = St.newAppState(p, { currency: s.currency, theme: document.documentElement.getAttribute('data-theme') });
    }
    persist();
    ui.setup = null;
    show('board');
    toast('Your garden is planted. The center square is already yours.');
  }

  // ============ BOARD ============
  function boardTitle() {
    if (!app.duo) return 'Your 2027 garden';
    var p = player();
    return p.name ? possessive(p.name) + ' 2027 garden' : (app.active === 0 ? 'Your 2027 garden' : 'Partner’s 2027 garden');
  }

  function cellState(p, i) { return i === St.FREE ? 'free' : ['open', 'half', 'done'][p.state[i]] || 'open'; }

  function cellHTML(p, s, i, inLine, extraCls) {
    var st = cellState(p, i);
    var a = s.grid[i];
    var label = i === St.FREE ? 'I started' : St.cellLabel(a, cur());
    var art = '';
    if (st === 'half') art = Art.svg('seedling', { variant: i, width: 3.2 });
    else if (st !== 'open') art = Art.svg(inLine ? 'bloom' : 'sprout', { variant: i, width: 3.2, vb: inLine ? '67 30 66 86' : null });
    var aria = i === St.FREE ? 'Free square: I started. Already done.'
      : money(a) + ', ' + (st === 'done' ? 'saved' + (inLine ? ', part of a bingo' : '') + '. Tap for options.' : st === 'half' ? 'half saved. Tap when you save the rest.' : 'not saved yet. Tap when you save it.');
    return '<button type="button" class="cell s-' + st + (inLine ? ' in-line' : '') + (extraCls ? ' ' + extraCls : '') + '" data-i="' + i + '" aria-label="' + esc(aria) + '">' +
      '<span class="amt num" aria-hidden="true">' + esc(label) + '</span><span class="pic">' + art + '</span>' +
      (st === 'half' ? '<span class="tag" aria-hidden="true">½ saved</span>' : '') + '</button>';
  }

  function lineCells(lines) {
    var set = {};
    lines.forEach(function (k) { St.LINES[k].forEach(function (i) { set[i] = true; }); });
    return set;
  }

  function maxLabelLen(s) {
    var m = 0;
    s.grid.forEach(function (a, i) { if (i !== St.FREE) m = Math.max(m, St.cellLabel(a, cur()).length); });
    return Math.max(5, Math.min(8, m));
  }

  function renderBoard() {
    var p = player();
    var s = St.summary(p, Date.now());
    var inLine = lineCells(s.lines);
    var cells = '';
    for (var i = 0; i < 25; i++) cells += cellHTML(p, s, i, !!inLine[i]);
    var seg = '';
    if (app.duo) {
      seg = '<div class="seg" role="group" aria-label="Whose garden" style="margin-top:12px">' + app.players.map(function (pl, k) {
        return '<button type="button" data-act="player" data-v="' + k + '" aria-pressed="' + (k === app.active) + '">' + esc(pname(pl, k)) + '</button>';
      }).join('') + '</div>';
    }
    var a2hs = '';
    if (env.mobile && !env.standalone() && !app.a2hsDismissed) {
      a2hs = '<section class="panel" aria-labelledby="a2-t"><div><h2 id="a2-t">Keep it on your Home Screen</h2><p class="muted">It opens like an app and works offline. Your garden stays on this phone.</p></div>' +
        '<div class="actions"><button class="btn primary" data-act="a2hs">Show me how</button><button class="btn quiet" data-act="a2hs-dismiss">Not now</button></div></section>';
    }
    root.innerHTML =
      '<div class="topbar"><span class="wordmark">QuietMoneyClub</span><button class="icon-btn" data-act="settings" aria-label="Settings">' + ICON.settings + '</button></div>' +
      seg +
      '<section class="board-head" aria-labelledby="bh"><h1 id="bh">' + esc(boardTitle()) + '</h1>' +
      '<p class="hero-amt"><span class="big num" id="saved">' + money(s.saved) + '</span><span class="of">saved of <span class="num" id="goalv">' + money(s.goal) + '</span></span></p>' +
      '<div class="progress"><svg id="prog" role="img" aria-label=""></svg><span class="pct num" id="pct"></span></div>' +
      '<div class="stats" id="stats"></div><p class="nudge" id="nudge" hidden></p></section>' +
      '<div class="board" id="board" role="group" aria-label="Savings board, 5 by 5 squares" data-len="' + maxLabelLen(s) + '">' + cells + '</div>' +
      '<div class="under"><div id="rnext"></div>' +
      '<div class="row2"><button class="btn" data-act="tight">' + ICON.cup + 'Tight week</button><button class="btn" data-act="share">' + ICON.share + 'Share</button></div>' +
      '<p class="hint" id="hint" hidden>Tap a square when you save it. Press and hold a square to undo.</p></div>' +
      (app.duo ? '<section class="together" id="together" aria-labelledby="tg-t"></section>' : '') +
      a2hs;
    updateHeader(false);
  }

  function drawProgress(svg, pct, seed) {
    if (!svg) return;
    var w = Math.max(60, Math.round(svg.getBoundingClientRect().width || 300));
    var h = Number(svg.getAttribute('height')) || 16;
    svg.setAttribute('viewBox', '0 0 ' + w + ' 16');
    var d = Art.wobblyLine(w, 8, seed || 11, 1);
    var p = Math.max(0, Math.min(100, pct * 100));
    var fill = svg.querySelector('.fill');
    if (!fill || svg.dataset.w !== String(w)) {
      svg.innerHTML = '<path class="track" d="' + d + '"/><path class="fill" d="' + d + '" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="100"/>';
      svg.dataset.w = String(w);
      fill = svg.querySelector('.fill');
      fill.getBoundingClientRect(); // start the transition from 0 on first paint
    }
    fill.style.opacity = p < 0.4 ? '0' : '1';
    fill.setAttribute('stroke-dashoffset', String(100 - p));
    fill.style.strokeDashoffset = String(100 - p);
  }

  var countAnim = 0;
  function countTo(el, from, to) {
    cancelAnimationFrame(countAnim);
    if (reduceMotion.matches || from === to) { el.textContent = money(to); return; }
    var t0 = performance.now(), dur = 420;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      var v = from + (to - from) * e;
      el.textContent = money(k < 1 ? Math.round(v) : to);
      if (k < 1) countAnim = requestAnimationFrame(step);
    })(t0);
  }

  function updateHeader(animate) {
    var p = player();
    var s = St.summary(p, Date.now());
    var savedEl = document.getElementById('saved');
    if (savedEl) {
      var prev = Number(savedEl.dataset.v || s.saved);
      if (animate) countTo(savedEl, prev, s.saved); else savedEl.textContent = money(s.saved);
      savedEl.dataset.v = String(s.saved);
    }
    var pctN = Math.floor(s.pct * 100);
    if (s.pct > 0 && pctN === 0) pctN = 1;
    var pctEl = document.getElementById('pct'); if (pctEl) pctEl.textContent = pctN + '% grown';
    var prog = document.getElementById('prog');
    if (prog) { prog.setAttribute('aria-label', pctN + ' percent of your goal saved'); drawProgress(prog, s.pct, 11 + (app.duo ? app.active * 7 : 0)); }
    var stats = document.getElementById('stats');
    if (stats) {
      stats.innerHTML =
        '<div class="stat"><b class="num">' + s.bingos + '</b><span>' + plural(s.bingos, 'bingo', 'bingos') + '</span></div>' +
        (s.blackout
          ? '<div class="stat"><b>All</b><span>lines in bloom</span></div>'
          : '<div class="stat"><b class="num">' + s.toNextBingo + '</b><span>' + plural(s.toNextBingo, 'square to next bingo', 'squares to next bingo') + '</span></div>') +
        '<div class="stat"><b class="num">' + s.streak + '</b><span>' + plural(s.streak, 'week in a row', 'weeks in a row') + '</span></div>';
    }
    var nudge = document.getElementById('nudge');
    if (nudge) {
      var msg = '';
      if (!p.log.length) msg = 'Start with any square. Tap it once you’ve set that amount aside.';
      else if (s.streak > 0 && !s.savedThisWeek && !s.blackout) msg = 'Save anything this week to keep your ' + s.streak + '-week streak. A tight-week half counts too.';
      nudge.hidden = !msg; nudge.textContent = msg;
    }
    var hint = document.getElementById('hint');
    if (hint) hint.hidden = p.log.length >= 4 || !p.log.length;
    var rn = document.getElementById('rnext');
    if (rn) {
      var idx = s.blackout ? -1 : (s.bingos < 5 ? s.bingos : 5);
      var r = idx >= 0 ? p.rewards[idx] : '';
      var label = idx === 5 ? 'Full garden reward:' : 'Bingo #' + (idx + 1) + ' reward:';
      if (idx < 0) { rn.innerHTML = s.blackout && p.rewards[5] ? '<p class="reward-next">' + Art.svg('bloom', { width: 3.4 }) + '<span><span class="muted">Your full garden reward:</span> ' + esc(p.rewards[5]) + '</span></p>' : ''; }
      else if (r) rn.innerHTML = '<p class="reward-next">' + Art.svg('bloom', { width: 3.4 }) + '<span><span class="muted">' + label + '</span> ' + esc(r) + '</span></p>';
      else rn.innerHTML = '<p class="reward-next">' + Art.svg('bloom', { width: 3.4 }) + '<span><button class="btn quiet" data-act="rewards" style="min-height:30px;padding:0;text-align:left">' + (idx === 5 ? 'Add a reward for your full garden' : 'Add a reward for your next bingo') + '</button></span></p>';
    }
    if (app.duo) renderTogether();
  }

  function renderTogether() {
    var el = document.getElementById('together'); if (!el) return;
    var lb = St.leaderboard(app, Date.now());
    var saved = 0, goal = 0;
    el.innerHTML = '<h2 id="tg-t">Growing together</h2><div class="lb">' + lb.map(function (r) {
      saved += r.saved; goal += r.goal;
      var pct = Math.floor(r.pct * 100);
      return '<div class="lb-row"><span class="lb-name">' + esc(pname(app.players[r.idx], r.idx)) + '</span><span class="lb-meta num">' + pct + '% grown, ' + r.bingos + ' ' + plural(r.bingos, 'bingo', 'bingos') + '</span>' +
        '<svg class="lb-line" data-pct="' + r.pct + '" data-seed="' + (31 + r.idx * 17) + '" aria-hidden="true"></svg></div>';
    }).join('') + '</div><p class="lb-sum">Together: <span class="num">' + money(saved) + '</span> of <span class="num">' + money(goal) + '</span> saved.</p>';
    el.querySelectorAll('svg.lb-line').forEach(function (svg) {
      var w = Math.max(60, Math.round(svg.getBoundingClientRect().width || 300));
      svg.setAttribute('viewBox', '0 0 ' + w + ' 10');
      var d = Art.wobblyLine(w, 5, Number(svg.dataset.seed), 0.7);
      var p = Math.max(0, Math.min(100, Number(svg.dataset.pct) * 100));
      svg.innerHTML = '<path d="' + d + '" fill="none" stroke="var(--line)" stroke-width="2.6" stroke-linecap="round"/>' +
        (p >= 0.4 ? '<path d="' + d + '" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="' + p + ' 200"/>' : '');
    });
  }

  function cellEl(i) { return root.querySelector('.cell[data-i="' + i + '"]'); }
  function refreshCell(i, extraCls, delay) {
    var el = cellEl(i); if (!el) return;
    var p = player(), s = St.summary(p, Date.now());
    var inLine = lineCells(s.lines);
    var hadFocus = document.activeElement === el;
    var tmp = document.createElement('div');
    tmp.innerHTML = cellHTML(p, s, i, !!inLine[i], reduceMotion.matches ? '' : extraCls);
    var n = tmp.firstChild;
    if (delay) n.style.setProperty('--d', delay + 'ms');
    el.replaceWith(n);
    if (hadFocus) n.focus({ preventScroll: true });
  }
  function refreshAllCells() {
    var board = document.getElementById('board'); if (!board) return;
    var p = player(), s = St.summary(p, Date.now());
    var inLine = lineCells(s.lines);
    var focused = document.activeElement && document.activeElement.classList.contains('cell') ? document.activeElement.dataset.i : null;
    var html = '';
    for (var i = 0; i < 25; i++) html += cellHTML(p, s, i, !!inLine[i]);
    board.innerHTML = html;
    if (focused !== null) { var f = cellEl(focused); if (f) f.focus({ preventScroll: true }); }
  }

  function onCell(i) {
    var p = player();
    if (i === St.FREE) { toast('The free square. You already started.'); return; }
    if (p.state[i] === 2) { openSquareMenu(i); return; }
    var r = St.markDone(p, i, Date.now());
    if (!r.changed) return;
    persist();
    refreshCell(i, 'grow');
    updateHeader(true);
    if (r.newLines.length) celebrate(r.newLines);
    else toast(r.from === 1 ? 'That half square is whole now. Nice.' : pick(SAVE_LINES));
  }

  function celebrate(newLines) {
    var s = St.summary(player(), Date.now());
    var order = [], seen = {};
    newLines.forEach(function (k) { St.LINES[k].forEach(function (i) { if (!seen[i]) { seen[i] = true; order.push(i); } }); });
    var still = !reduceMotion.matches;
    setTimeout(function () {
      order.forEach(function (i, n) { refreshCell(i, 'grow-slow washing', n * 90); });
    }, still ? 380 : 0);
    setTimeout(function () {
      if (s.blackout) openGarden(); else openBingo(newLines.length);
    }, still ? 1900 : 150);
  }

  // ---------- bingo + garden moments ----------
  function openBingo(count) {
    var p = player(), s = St.summary(p, Date.now());
    var nums = [];
    for (var n = s.bingos - count + 1; n <= s.bingos; n++) nums.push(n);
    var title = nums.length === 1 ? 'Bingo #' + nums[0] : 'Bingo #' + nums.slice(0, -1).join(', #') + ' and #' + nums[nums.length - 1];
    var rewards = nums.map(function (k) { return k <= 5 ? p.rewards[k - 1] : ''; }).filter(Boolean);
    var body = rewards.map(function (r) { return '<div class="reward"><small>Your reward</small>' + esc(r) + '</div>'; }).join('');
    var sub = nums.length === 1 ? 'A whole line in bloom. Take a moment with it.' : 'Two lines in bloom at once. Take a moment with it.';
    var next = s.toNextBingo ? '<p class="sub">' + s.toNextBingo + ' ' + plural(s.toNextBingo, 'square', 'squares') + ' to your next one.</p>' : '';
    openSheet('<div class="celebrate">' + Art.svg('bloom', { cls: 'draw-in', width: 1.6 }) +
      '<h2 id="sh-t">' + title + '</h2><p class="sub">' + sub + '</p>' + body + next +
      '<div class="foot"><button class="btn primary block" data-act="close">Back to my garden</button></div></div>');
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function openGarden() {
    var p = player(), s = St.summary(p, Date.now());
    var r = p.rewards[5];
    openSheet('<div class="celebrate">' + Art.svg('garden', { cls: 'draw-in wide', width: 1.7 }) +
      '<h2 id="sh-t">Your whole garden grew</h2><p class="sub">' + money(s.goal) + ' saved. Every square, every line.</p>' +
      (r ? '<div class="reward"><small>Your full garden reward</small>' + esc(r) + '</div>' : '') +
      '<div class="foot"><button class="btn primary block" data-act="share">' + ICON.share + 'Share my garden</button><button class="btn quiet" data-act="close">Close</button></div></div>',
      { share: function () { openShare(); } });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  // ---------- square menu (undo) ----------
  function openSquareMenu(i) {
    if (i === St.FREE) { toast('The free square. You already started.'); return; }
    var p = player(), a = St.amountsFor(p).grid[i], st = p.state[i];
    if (st === 0) return;
    var t = St.lastSaveTime(p, i);
    var when = t ? ' on ' + fmtDate(t) : '';
    var halfBefore = st === 2 && p.log.filter(function (e) { return e.i === i; }).length >= 2;
    var sub = st === 2 ? 'Saved' + when + '.' : 'Half saved (' + money(a / 2) + ')' + when + '.';
    var btns = st === 2
      ? '<button class="btn block" data-act="undo">' + (halfBefore ? 'Back to half saved' : 'Mark as not saved') + '</button>'
      : '<button class="btn primary block" data-act="finish">I saved the rest</button><button class="btn block" data-act="undo">Undo the half save</button>';
    openSheet('<h2 id="sh-t"><span class="num">' + money(a) + '</span> square</h2><p class="sub">' + sub + '</p>' +
      '<div class="foot">' + btns + '<button class="btn quiet" data-act="close">Keep it as it is</button></div>', {
        undo: function () {
          St.undo(p, i); persist(); closeSheet();
          refreshAllCells(); updateHeader(true);
          toast(p.state[i] === 1 ? 'Back to half saved.' : 'Okay. That square is open again.');
        },
        finish: function () { closeSheet(); onCell(i); },
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  // ---------- tight week ----------
  function openTight() {
    var p = player(), grid = St.amountsFor(p).grid;
    var probe = { state: p.state.slice() };
    var i = (function () { var best = -1; grid.forEach(function (a, k) { if (k !== St.FREE && probe.state[k] === 0 && (best < 0 || a < grid[best])) best = k; }); return best; })();
    if (i < 0) { toast('Every square is already growing. Nothing to halve.'); return; }
    openSheet('<h2 id="sh-t">Tight week?</h2><p class="sub">Save half today. The rest can wait.</p>' +
      '<div class="body"><p>Your smallest open square is <b class="num">' + money(grid[i]) + '</b>. Set aside <b class="num">' + money(grid[i] / 2) + '</b> and it becomes a seedling. Finish it any time. It still counts for your streak, and your goal stays the same.</p></div>' +
      '<div class="foot"><button class="btn primary block" data-act="go">Save ' + money(grid[i] / 2) + ' this week</button><button class="btn quiet" data-act="close">Not now</button></div>', {
        go: function () {
          var r = St.tightWeek(p, Date.now());
          closeSheet();
          if (!r.changed) return;
          persist();
          refreshCell(r.index, 'grow');
          updateHeader(true);
          var el = cellEl(r.index);
          if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
          toast('Half of ' + money(grid[r.index]) + ' saved. The rest can wait.');
        },
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  // ============ SHARE CARD ============
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fitFont(ctx, text, weight, size, family, maxW) {
    while (size > 18) { ctx.font = weight + ' ' + size + 'px ' + family; if (ctx.measureText(text).width <= maxW) break; size -= 2; }
    return size;
  }

  function drawCard(fmt, showAmounts) {
    var fontsReady = document.fonts && document.fonts.load
      ? Promise.all([document.fonts.load('500 40px Fraunces'), document.fonts.load('500 40px "DM Sans"'), document.fonts.load('400 40px "DM Sans"')]).catch(function () {})
      : Promise.resolve();
    return fontsReady.then(function () {
      var W = 1080, H = fmt === 'square' ? 1080 : 1920;
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var ctx = cv.getContext('2d');
      var C = { paper: cssVar('--paper'), surface: cssVar('--surface'), line: cssVar('--line'), ink: cssVar('--ink'), muted: cssVar('--muted-text'), accent: cssVar('--accent'), soft: cssVar('--accent-soft'), aink: cssVar('--accent-ink'), bloom: cssVar('--bloom') };
      var SERIF = 'Fraunces, Georgia, serif', SANS = '"DM Sans", -apple-system, sans-serif';
      var p = player(), s = St.summary(p, Date.now());
      var inLine = lineCells(s.lines);
      var title = app.duo && p.name ? possessive(p.name) + ' 2027 savings garden' : 'My 2027 savings garden';
      var pct = Math.floor(s.pct * 100); if (s.pct > 0 && pct === 0) pct = 1;
      ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = 'alphabetic';

      var M, bx, by, bs, gap, center = fmt === 'square';
      if (!center) {
        M = 120;
        ctx.fillStyle = C.ink; ctx.textAlign = 'left';
        var T0 = 300;
        fitFont(ctx, title, 500, 66, SERIF, W - 2 * M); ctx.fillText(title, M, T0);
        var big = showAmounts ? money(s.saved) : pct + '%';
        var size = fitFont(ctx, big, 500, 140, SANS, W - 2 * M);
        ctx.fillText(big, M, T0 + 40 + size);
        ctx.fillStyle = C.muted; ctx.font = '400 42px ' + SANS;
        ctx.fillText(showAmounts ? 'saved of ' + money(s.goal) + ', ' + pct + '% grown' : 'of my goal saved so far', M, T0 + 40 + size + 66);
        // progress line
        var lw = W - 2 * M, ly = T0 + 40 + size + 120;
        var d = new Path2D(Art.wobblyLine(lw, 10, 11 + (app.duo ? app.active * 7 : 0), 2.2));
        ctx.save(); ctx.translate(M, ly); ctx.lineCap = 'round';
        ctx.strokeStyle = C.line; ctx.lineWidth = 8; ctx.stroke(d);
        if (pct > 0) { ctx.setLineDash([lw * s.pct * 1.01, 99999]); ctx.strokeStyle = C.accent; ctx.lineWidth = 9; ctx.stroke(d); ctx.setLineDash([]); }
        ctx.restore();
        bs = W - 2 * M; bx = M; by = ly + 70; gap = 15;
      } else {
        M = 72;
        ctx.fillStyle = C.ink; ctx.textAlign = 'center';
        fitFont(ctx, title, 500, 50, SERIF, W - 2 * M); ctx.fillText(title, W / 2, 128);
        var big2 = showAmounts ? money(s.saved) : pct + '% grown';
        var sub2 = showAmounts ? '  saved of ' + money(s.goal) : '';
        ctx.font = '500 72px ' + SANS; var w1 = ctx.measureText(big2).width;
        ctx.font = '400 34px ' + SANS; var w2 = ctx.measureText(sub2).width;
        var sx = W / 2 - (w1 + w2) / 2;
        ctx.textAlign = 'left'; ctx.fillStyle = C.ink; ctx.font = '500 72px ' + SANS; ctx.fillText(big2, sx, 222);
        ctx.fillStyle = C.muted; ctx.font = '400 34px ' + SANS; ctx.fillText(sub2, sx + w1, 222);
        bs = 640; bx = (W - bs) / 2; by = 272; gap = 12;
      }

      // board
      var cs = (bs - 4 * gap) / 5;
      var lab = Math.max(5, Math.min(8, maxLabelLen(s)));
      var fsOpen = Math.round(cs * ({ 5: 0.215, 6: 0.19, 7: 0.17, 8: 0.15 }[lab]));
      var colors = { ink: C.aink, leaf: C.accent, leafAlpha: 0.42, bloom: C.bloom, soft: C.soft, inkDot: C.aink };
      for (var i = 0; i < 25; i++) {
        var r = Math.floor(i / 5), c = i % 5;
        var x = bx + c * (cs + gap), y = by + r * (cs + gap);
        var st = cellState(p, i);
        roundRect(ctx, x, y, cs, cs, cs * 0.2);
        if (st === 'open') { ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke(); }
        else if (st === 'half') {
          ctx.fillStyle = C.surface; ctx.fill();
          ctx.save(); ctx.clip(); ctx.fillStyle = C.soft; ctx.fillRect(x, y + cs / 2, cs, cs / 2); ctx.restore();
          roundRect(ctx, x, y, cs, cs, cs * 0.2); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
        } else { ctx.fillStyle = C.soft; ctx.fill(); }
        ctx.textAlign = 'center';
        if (st === 'open') {
          if (showAmounts) { ctx.fillStyle = C.ink; ctx.font = '500 ' + fsOpen + 'px ' + SANS; ctx.fillText(St.cellLabel(s.grid[i], cur()), x + cs / 2, y + cs / 2 + fsOpen * 0.36); }
          continue;
        }
        var label = i === St.FREE ? 'I started' : (showAmounts ? St.cellLabel(s.grid[i], cur()) : '');
        if (label) { ctx.fillStyle = C.aink; ctx.font = '500 ' + Math.round(i === St.FREE ? cs * 0.13 : fsOpen * 0.8) + 'px ' + SANS; ctx.fillText(label, x + cs / 2, y + cs * 0.2); }
        var motif = st === 'half' ? 'seedling' : (inLine[i] ? 'bloom' : 'sprout');
        var aw = st === 'half' ? cs * 0.52 : cs * (inLine[i] ? 0.8 : 0.72), ah = st === 'half' ? cs * 0.44 : cs * (inLine[i] ? 0.72 : 0.64);
        var ay = st === 'half' ? y + cs - cs * 0.25 - ah : y + cs - cs * 0.03 - ah;
        Art.paint(ctx, Art.svg(motif, { variant: i, width: 3.2, vb: motif === 'bloom' ? '67 30 66 86' : null }), x + (cs - aw) / 2, ay, aw, ah, colors);
        if (st === 'half') { ctx.fillStyle = C.aink; ctx.font = '500 ' + Math.round(cs * 0.11) + 'px ' + SANS; ctx.fillText('½ saved', x + cs / 2, y + cs * 0.92); }
      }

      // footer
      var stat = s.bingos + ' ' + plural(s.bingos, 'bingo', 'bingos') + (s.streak ? '    ' + s.streak + '-week streak' : '');
      if (!center) {
        var fy = by + bs + 86;
        ctx.textAlign = 'left'; ctx.fillStyle = C.ink; ctx.font = '500 44px ' + SANS; ctx.fillText(stat, M, fy);
        ctx.fillStyle = C.muted; ctx.font = '400 40px ' + SERIF; ctx.fillText('Save a little. Watch it grow.', M, fy + 70);
        Art.paint(ctx, Art.svg('sprout', { variant: 3, width: 3.2 }), W - M - 110, by + bs + 40, 110, 110, { ink: C.ink, leaf: C.accent, leafAlpha: 0.42, bloom: C.bloom, soft: C.soft, inkDot: C.ink });
        ctx.fillStyle = C.muted; ctx.font = '500 30px ' + SANS; ctx.fillText('QuietMoneyClub', M, fy + 136);
      } else {
        ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = '500 34px ' + SANS; ctx.fillText(stat, W / 2, by + bs + 70);
        ctx.fillStyle = C.muted; ctx.font = '500 24px ' + SANS; ctx.fillText('QuietMoneyClub', W / 2, H - 44);
      }
      return cv;
    });
  }

  function canShareFiles(type) {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x' + (type === 'application/json' ? '.json' : '.png'), { type: type })] })); }
    catch (e) { return false; }
  }
  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function openShare() {
    var st = { fmt: 'story', amounts: true, blob: null };
    var shareFiles = env.mobile && canShareFiles('image/png');
    openSheet('<h2 id="sh-t">Share your garden</h2><p class="sub">A picture of your board, ready to post or send.</p>' +
      '<div class="body"><div class="seg" role="group" aria-label="Image size"><button type="button" data-act="fmt" data-v="story" aria-pressed="true">Story</button><button type="button" data-act="fmt" data-v="square" aria-pressed="false">Square post</button></div>' +
      '<label class="check-row"><input type="checkbox" id="sh-amt" checked> Show amounts</label>' +
      '<div class="share-prev"><img id="sh-img" alt="Preview of your share image"></div></div>' +
      '<div class="foot"><button class="btn primary block" data-act="go" id="sh-go" disabled>' + ICON.share + (shareFiles ? 'Share image' : 'Save image') + '</button><button class="btn quiet" data-act="close">Close</button></div>', {
        fmt: function (b) {
          st.fmt = b.dataset.v;
          sheet.querySelectorAll('[data-act="fmt"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          build();
        },
        go: function () {
          if (!st.blob) return;
          var name = 'my-2027-savings-garden-' + st.fmt + '.png';
          if (shareFiles) {
            var f = new File([st.blob], name, { type: 'image/png' });
            navigator.share({ files: [f], title: 'My 2027 savings garden' }).catch(function (e) { if (e && e.name !== 'AbortError') download(st.blob, name); });
          } else { download(st.blob, name); toast('Image saved.'); }
        },
      }, function () {
        document.getElementById('sh-amt').addEventListener('change', function (e) { st.amounts = e.target.checked; build(); });
        build();
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
    function build() {
      var go = document.getElementById('sh-go'); if (go) go.disabled = true;
      st.blob = null;
      drawCard(st.fmt, st.amounts).then(function (cv) {
        var img = document.getElementById('sh-img');
        if (img) img.src = cv.toDataURL('image/png');
        cv.toBlob(function (b) { st.blob = b; var g = document.getElementById('sh-go'); if (g) g.disabled = !b; }, 'image/png');
      }).catch(function () { toast('Couldn’t draw the image. Try again.'); });
    }
  }

  // ============ ADD TO HOME SCREEN ============
  function stepsHTML(items) {
    return '<ol>' + items.map(function (t, k) {
      return '<li><span class="n num">' + Art.svg('circle-loop', { vb: '50 12 100 100', width: 2.6, variant: k }) + (k + 1) + '</span><span>' + t + '</span></li>';
    }).join('') + '</ol>';
  }
  var GLYPH_SHARE = '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v11M8 7.2l4-3.7 4 3.7"/><path d="M8.5 10.5H7a1.5 1.5 0 0 0-1.5 1.5v6.5A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5h-1.5"/></svg>';
  var GLYPH_MENU = '<svg class="glyph" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';

  function openA2HS() {
    var html, actions = {};
    if (env.standalone()) {
      html = '<h2 id="sh-t">You’re all set</h2><p class="sub">This is already on your Home Screen. It opens like an app and works offline.</p>' +
        '<div class="foot"><button class="btn primary block" data-act="close">Lovely</button></div>';
    } else if (env.ios) {
      var safariNote = env.iosSafari ? '' : '<p class="sub">If you don’t see “Add to Home Screen”, open this page in Safari and try again.</p>';
      html = '<h2 id="sh-t">Add it to your Home Screen</h2><p class="sub">Three taps. It will open like an app and work offline.</p>' + safariNote +
        '<div class="body how">' + stepsHTML([
          'Tap the Share button ' + GLYPH_SHARE + (env.ipad ? ' at the top of the screen.' : ' at the bottom of Safari. On some iPhones it sits next to the address bar.'),
          'Scroll down and tap <b>Add to Home Screen</b>.',
          'Tap <b>Add</b>. Then open your garden from the Home Screen.',
        ]) + '</div>' +
        '<p class="sub">Your garden lives inside the Home Screen app. If you already started in Safari, save a backup in Settings and restore it there.</p>' +
        '<div class="pointer ' + (env.ipad ? 'up' : 'down') + '">' + Art.svg('arrow-r', { width: 3 }) + '</div>' +
        '<div class="foot"><button class="btn primary block" data-act="close">Got it</button></div>';
    } else if (env.android) {
      html = '<h2 id="sh-t">Add it to your Home Screen</h2><p class="sub">It will open like an app and work offline.</p>' +
        (deferredPrompt ? '<div class="body"><button class="btn primary block" data-act="install">Add to Home Screen</button><p class="sub">Or do it from the browser menu:</p></div>' : '') +
        '<div class="pointer up">' + Art.svg('arrow-r', { width: 3 }) + '</div>' +
        '<div class="body how">' + stepsHTML([
          'Tap the menu ' + GLYPH_MENU + ' at the top right of Chrome.',
          'Tap <b>Add to Home screen</b> or <b>Install app</b>.',
          'Tap <b>Install</b> or <b>Add</b>. Then open your garden from the Home Screen.',
        ]) + '</div>' +
        '<div class="foot"><button class="btn ' + (deferredPrompt ? '' : 'primary ') + 'block" data-act="close">Got it</button></div>';
      actions.install = function () {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (c) { deferredPrompt = null; closeSheet(); if (c && c.outcome === 'accepted') toast('Added. Open it from your Home Screen.'); }).catch(function () {});
      };
    } else {
      html = '<h2 id="sh-t">Use it on your phone</h2><p class="sub">Open this same link on your phone, then add it to the Home Screen.</p>' +
        '<div class="body how"><p><b>iPhone (Safari)</b></p>' + stepsHTML(['Tap Share ' + GLYPH_SHARE + '.', 'Tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>.']) +
        '<p><b>Android (Chrome)</b></p>' + stepsHTML(['Tap the menu ' + GLYPH_MENU + '.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Tap <b>Install</b>.']) + '</div>' +
        '<div class="foot"><button class="btn primary block" data-act="close">Got it</button></div>';
    }
    openSheet(html, actions);
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  // ============ SETTINGS ============
  function renderSettings() {
    var p = player();
    var swatches = St.THEMES.map(function (t) {
      var cols = { sage: ['#FAF6EF', '#E6EEE1', '#7E9F79'], clay: ['#F8F2EA', '#F4E4D8', '#C48A68'], sky: ['#F5F5F0', '#E3EDF0', '#7FA1AE'] }[t];
      return '<button type="button" class="theme-opt" data-act="theme" data-v="' + t + '" aria-pressed="' + (app.theme === t) + '"><span class="swatch" aria-hidden="true">' + cols.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' + THEME_NAMES[t] + '</button>';
    }).join('');
    var who = app.duo ? ' for ' + esc(pname(p, app.active)) : '';
    var duoRows = app.duo
      ? '<div class="set-row"><div class="txt"><div class="k">Names</div><div class="v">' + app.players.map(function (pl, k) { return esc(pname(pl, k)); }).join(' and ') + '</div></div><button class="btn" data-act="names">Edit</button></div>' +
        '<div class="set-row"><div class="txt"><div class="k">Two gardens</div><div class="v">Switch between them at the top of your board.</div></div><button class="btn" data-act="solo">Use one</button></div>'
      : '<div class="set-row"><div class="txt"><div class="k">Save with a partner</div><div class="v">Two boards, each with its own goal.</div></div><button class="btn" data-act="duo">' + (app.players[1] ? 'Turn on' : 'Set up') + '</button></div>';
    root.innerHTML = '<section class="settings">' +
      '<div class="topbar" style="margin-top:6px"><h1>Settings</h1><button class="btn" data-act="board" style="min-height:44px;padding:8px 18px">Done</button></div>' +
      '<div class="set-group"><h2>Colors</h2><div class="themes">' + swatches + '</div></div>' +
      '<div class="set-group"><h2 id="cur-h">Currency</h2><div class="chips" role="group" aria-labelledby="cur-h">' + St.CURRENCIES.map(function (k) {
        return '<button type="button" class="chip" data-act="cur" data-v="' + esc(k) + '" aria-pressed="' + (k === app.currency) + '">' + esc(k) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="set-group"><h2>Your plan' + who + '</h2><div class="set-card">' +
        '<div class="set-row"><div class="txt"><div class="k">Goal and pace</div><div class="v"><span class="num">' + money(p.goal) + '</span>, ' + PACE[p.pace].t.toLowerCase() + '</div></div><button class="btn" data-act="goal">Change</button></div>' +
        '<div class="set-row"><div class="txt"><div class="k">Bingo rewards</div><div class="v">' + p.rewards.filter(Boolean).length + ' of 6 written</div></div><button class="btn" data-act="rewards">Edit</button></div>' +
      '</div></div>' +
      '<div class="set-group"><h2>Partner</h2><div class="set-card">' + duoRows + '</div></div>' +
      '<div class="set-group"><h2>Backup</h2><p>Your garden lives only on this phone. Save a backup file now and then, so it’s never lost.</p><div class="set-card">' +
        '<div class="set-row"><div class="txt"><div class="k">Save a backup file</div></div><button class="btn" data-act="export">Save</button></div>' +
        '<div class="set-row"><div class="txt"><div class="k">Restore from a file</div></div><button class="btn" data-act="restore">Restore</button></div>' +
      '</div></div>' +
      '<div class="set-group"><h2>Home Screen</h2><div class="set-card"><div class="set-row"><div class="txt"><div class="k">Open it like an app</div><div class="v">' + (env.standalone() ? 'Already on your Home Screen.' : 'Works offline once added.') + '</div></div><button class="btn" data-act="a2hs">How</button></div></div></div>' +
      '<div class="set-group"><h2>Start over</h2><div class="set-card"><div class="set-row"><div class="txt"><div class="k">Clear this garden</div><div class="v">Removes everything from this phone.</div></div><button class="btn" data-act="reset">Clear</button></div></div></div>' +
      '<div class="foot-note">' + Art.svg('can', { width: 1.9 }) + '<p>No account, no tracking. Your data stays on this phone.</p><p>QuietMoneyClub, 2027 Savings Bingo</p></div>' +
      '</section>';
  }

  function openGoalSheet() {
    var p = player();
    var draft = { pace: p.pace };
    openSheet('<h2 id="sh-t">Change goal and pace</h2><p class="sub">Your squares will get new amounts. Squares you’ve already saved stay saved.</p>' +
      '<div class="body">' + goalField('g2', p.goal, app.currency) + '<div class="choices" role="radiogroup" aria-label="Pace" id="g2-pace">' + paceChoices(p.goal, p.pace, app.currency) + '</div></div>' +
      '<div class="foot"><button class="btn primary block" data-act="save">Update my garden</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
        save: function () {
          var g = readGoal(document.getElementById('g2'), 'g2-err'); if (g === null) return;
          var r = sheet.querySelector('input[name="pace"]:checked');
          St.changeGoal(p, g, r ? r.value : draft.pace);
          persist(); closeSheet(); renderSettings(); toast('Your garden has new amounts.');
        },
      }, function () {
        var gi = document.getElementById('g2');
        bindGoalInput(gi);
        gi.addEventListener('change', function () {
          var g = St.clampGoal(digits(gi.value)); if (g === null) return;
          var sel = sheet.querySelector('input[name="pace"]:checked');
          document.getElementById('g2-pace').innerHTML = paceChoices(g, sel ? sel.value : draft.pace, app.currency);
        });
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function openRewardsSheet(after) {
    var p = player();
    openSheet('<h2 id="sh-t">Bingo rewards' + (app.duo ? ' for ' + esc(pname(p, app.active)) : '') + '</h2><p class="sub">Small treats. You’ll see each one when a line fills up.</p>' +
      '<div class="body rewards">' + rewardFields(p.rewards) + '</div>' +
      '<div class="foot"><button class="btn primary block" data-act="save">Save rewards</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
        save: function () {
          var r = readRewards();
          p.rewards = r.map(function (x) { return String(x).replace(/\s+/g, ' ').trim().slice(0, 80); });
          persist(); closeSheet(); if (after) after(); toast('Rewards saved.');
        },
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function openDuoSheet() {
    var p0 = app.players[0];
    if (app.players[1]) {
      app.duo = true; app.active = 0; persist(); renderSettings();
      toast(possessive(pname(app.players[1], 1)) + ' garden is back.');
      return;
    }
    openSheet('<h2 id="sh-t">Save with a partner</h2><p class="sub">Two gardens side by side, each with its own goal. Friendly, not a race.</p>' +
      '<div class="body"><div class="field"><label for="n0">Your name</label><input class="text-input" id="n0" maxlength="24" autocomplete="off" value="' + esc(p0.name) + '" placeholder="You"></div>' +
      '<div class="field"><label for="n1">Partner’s name</label><input class="text-input" id="n1" maxlength="24" autocomplete="off" placeholder="Partner"></div>' +
      '<div class="field"><span class="label">Partner’s goal</span>' + goalField('g3', 2027, app.currency) + '</div>' +
      '<div class="choices" role="radiogroup" aria-label="Partner’s pace" id="g3-pace">' + paceChoices(2027, 'steady', app.currency) + '</div></div>' +
      '<div class="foot"><button class="btn primary block" data-act="save">Plant two gardens</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
        save: function () {
          var g = readGoal(document.getElementById('g3'), 'g3-err'); if (g === null) return;
          var r = sheet.querySelector('input[name="pace"]:checked');
          p0.name = document.getElementById('n0').value.trim().slice(0, 24);
          var p1 = St.newPlayer({ name: document.getElementById('n1').value, goal: g, pace: r ? r.value : 'steady' });
          app.players[1] = p1; app.duo = true; app.active = 0;
          persist(); closeSheet(); show('board'); toast('Two gardens planted. Switch between them at the top.');
        },
      }, function () {
        var gi = document.getElementById('g3'); bindGoalInput(gi);
        gi.addEventListener('change', function () {
          var g = St.clampGoal(digits(gi.value)); if (g === null) return;
          var sel = sheet.querySelector('input[name="pace"]:checked');
          document.getElementById('g3-pace').innerHTML = paceChoices(g, sel ? sel.value : 'steady', app.currency);
        });
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function openNamesSheet() {
    openSheet('<h2 id="sh-t">Names</h2><div class="body">' + app.players.map(function (pl, k) {
      return '<div class="field"><label for="nm' + k + '">' + (k === 0 ? 'First garden' : 'Second garden') + '</label><input class="text-input" id="nm' + k + '" maxlength="24" autocomplete="off" value="' + esc(pl.name) + '" placeholder="' + (k === 0 ? 'You' : 'Partner') + '"></div>';
    }).join('') + '</div><div class="foot"><button class="btn primary block" data-act="save">Save names</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
      save: function () {
        app.players.forEach(function (pl, k) { pl.name = document.getElementById('nm' + k).value.trim().slice(0, 24); });
        persist(); closeSheet(); renderSettings();
      },
    });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function openSoloSheet() {
    var n = pname(app.players[1], 1);
    openSheet('<h2 id="sh-t">Back to one garden?</h2><p class="sub">' + esc(possessive(n)) + ' garden stays saved on this phone. Turn partner mode on again any time to bring it back.</p>' +
      '<div class="foot"><button class="btn primary block" data-act="go">Use one garden</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
        go: function () { app.duo = false; app.active = 0; persist(); closeSheet(); renderSettings(); },
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  function backupName() { var d = new Date(); return 'savings-garden-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json'; }
  function exportBackup(rawText) {
    var text = rawText || St.exportBackup(app, Date.now());
    var name = rawText ? 'savings-garden-unreadable-data.json' : backupName();
    var blob = new Blob([text], { type: 'application/json' });
    if (env.mobile && canShareFiles('application/json')) {
      var f = new File([blob], name, { type: 'application/json' });
      navigator.share({ files: [f], title: 'Savings garden backup' }).then(function () { toast('Backup saved.'); }).catch(function (e) { if (e && e.name !== 'AbortError') { download(blob, name); toast('Backup file saved.'); } });
      return;
    }
    download(blob, name);
    toast('Backup file saved.');
  }

  function startImport() { fileIn.value = ''; fileIn.click(); }
  fileIn.addEventListener('change', function () {
    var f = fileIn.files && fileIn.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var res;
      try { res = St.importBackup(String(rd.result || '')); }
      catch (e) { openSheet('<h2 id="sh-t">That file didn’t work</h2><p class="sub">' + esc(e.message || 'It isn’t a backup from this app.') + ' Pick a file that ends in .json and came from “Save a backup file”.</p><div class="foot"><button class="btn primary block" data-act="close">Okay</button></div>'); return; }
      var st = res.state, p0 = st.players[0], s0 = St.summary(p0, Date.now());
      var when = res.exportedAt ? ' from ' + fmtDate(Date.parse(res.exportedAt)) : '';
      openSheet('<h2 id="sh-t">Restore this backup?</h2><p class="sub">Backup' + when + ': ' + St.money(s0.saved, st.currency) + ' saved of ' + St.money(s0.goal, st.currency) + (st.players.length > 1 ? ', with two gardens' : '') + '. It will replace what’s on this phone now.</p>' +
        '<div class="foot"><button class="btn primary block" data-act="go">Restore backup</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
          go: function () { app = st; persist(); applyTheme(); ui.setup = null; show('board'); toast('Backup restored.'); },
        });
    };
    rd.onerror = function () { toast('Couldn’t read that file.'); };
    rd.readAsText(f);
  });

  function openResetSheet() {
    openSheet('<h2 id="sh-t">Start over?</h2><p class="sub">This clears your garden from this phone and can’t be undone. Save a backup first if you might want it back.</p>' +
      '<div class="foot"><button class="btn block" data-act="backup">Save a backup first</button><button class="btn primary block" data-act="go">Clear and start over</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
        backup: function () { exportBackup(); },
        go: function () {
          try { localStorage.removeItem(St.STORAGE_KEY); } catch (e) { /* ignore */ }
          var theme = app.theme, c = app.currency;
          app = null; closeSheet();
          ui.setup = { step: 0, goal: 2027, currency: c, pace: 'steady', rewards: ['', '', '', '', '', ''] };
          applyTheme(theme); show('setup');
        },
      });
    sheet.setAttribute('aria-labelledby', 'sh-t');
  }

  // ============ RECOVERY ============
  function renderRecover(reason, raw) {
    ui.view = 'recover';
    root.innerHTML = '<section class="recover"><div class="topbar"><span class="wordmark">QuietMoneyClub</span></div>' +
      '<h1>We couldn’t open your saved garden</h1><p class="muted">' + esc(reason) + '</p>' +
      '<p>Nothing has been deleted. Save the old data as a file first, then restore a backup or start fresh.</p>' +
      '<div class="foot"><button class="btn primary block" data-act="rawsave">Save the old data as a file</button><button class="btn block" data-act="restore">Restore from a backup file</button><button class="btn quiet" data-act="fresh">Start fresh</button></div></section>';
    root.dataset.raw = raw || '';
  }

  // ============ EVENTS ============
  root.addEventListener('click', function (e) {
    var cell = e.target.closest('.cell');
    if (cell && ui.view === 'board') {
      if (press.suppress) { press.suppress = false; return; }
      onCell(Number(cell.dataset.i));
      return;
    }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    switch (a) {
      // setup
      case 'next': setupNext(); break;
      case 'back': ui.setup.step = Math.max(0, ui.setup.step - 1); renderSetup(); break;
      case 'qp': { var gi = document.getElementById('goal'); gi.value = grouped(v); gi.dispatchEvent(new Event('input')); break; }
      case 'cur':
        if (ui.view === 'setup') {
          ui.setup.goal = St.clampGoal(digits(document.getElementById('goal').value)) || ui.setup.goal;
          ui.setup.currency = v; renderSetup();
        } else { app.currency = v; persist(); renderSettings(); }
        break;
      case 'finish': setupFinish(true); break;
      case 'skip': setupFinish(false); break;
      // board
      case 'settings': show('settings'); break;
      case 'board': show('board'); break;
      case 'player': app.active = Number(v) === 1 ? 1 : 0; persist(); renderBoard(); break;
      case 'tight': openTight(); break;
      case 'share': openShare(); break;
      case 'rewards': openRewardsSheet(ui.view === 'board' ? function () { updateHeader(false); } : renderSettings); break;
      case 'a2hs': openA2HS(); break;
      case 'a2hs-dismiss': app.a2hsDismissed = true; persist(); var card = root.querySelector('.a2hs-card'); if (card) card.remove(); toast('You can find it again in Settings.'); break;
      // settings
      case 'theme': app.theme = v; persist(); applyTheme(); renderSettings(); break;
      case 'goal': openGoalSheet(); break;
      case 'duo': openDuoSheet(); break;
      case 'names': openNamesSheet(); break;
      case 'solo': openSoloSheet(); break;
      case 'export': exportBackup(); break;
      case 'restore': startImport(); break;
      case 'reset': openResetSheet(); break;
      // recovery
      case 'rawsave': exportBackup(root.dataset.raw || ''); break;
      case 'fresh':
        openSheet('<h2 id="sh-t">Start fresh?</h2><p class="sub">The unreadable data will be removed from this phone. Save it as a file first if you haven’t.</p><div class="foot"><button class="btn primary block" data-act="go">Start fresh</button><button class="btn quiet" data-act="close">Cancel</button></div>', {
          go: function () { try { localStorage.removeItem(St.STORAGE_KEY); } catch (x) { /* ignore */ } app = null; startSetup(); },
        });
        break;
    }
  });

  // long-press (or right-click) a saved square for the undo menu
  var press = { t: 0, x: 0, y: 0, suppress: false };
  function clearPress() { clearTimeout(press.t); press.t = 0; }
  // swallow the click that follows a long-press, but never a later, real tap
  function suppressSoon() { press.suppress = true; setTimeout(function () { press.suppress = false; }, 700); }
  root.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.cell'); press.suppress = false;
    if (!c || ui.view !== 'board') return;
    var i = Number(c.dataset.i);
    press.x = e.clientX; press.y = e.clientY;
    clearPress();
    press.t = setTimeout(function () {
      press.t = 0;
      if (i !== St.FREE && player().state[i] !== 0) { suppressSoon(); openSquareMenu(i); }
    }, 520);
  });
  root.addEventListener('pointermove', function (e) { if (press.t && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) clearPress(); });
  ['pointerup', 'pointercancel'].forEach(function (ev) { root.addEventListener(ev, clearPress); });
  root.addEventListener('contextmenu', function (e) {
    var c = e.target.closest('.cell'); if (!c) return;
    e.preventDefault(); clearPress();
    var i = Number(c.dataset.i);
    if (i !== St.FREE && player().state[i] !== 0 && !sheet.open) { suppressSoon(); openSquareMenu(i); }
  });

  var rz = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () { if (ui.view === 'board' && app) updateHeader(false); }, 150);
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; if (app) { app.a2hsDismissed = true; persist(); } });

  // ============ BOOT ============
  function boot() {
    var raw = null;
    try { raw = localStorage.getItem(St.STORAGE_KEY); } catch (e) { raw = null; }
    var r = St.parseStored(raw);
    if (!r.ok) { applyTheme('sage'); renderRecover(r.reason, raw); return; }
    app = r.state;
    applyTheme();
    if (!app) startSetup(); else show('board');
  }

  try { boot(); }
  catch (err) {
    // last line of defence: never leave a blank screen
    root.innerHTML = '<section class="recover"><h1>Something went wrong</h1><p class="muted">' + esc(err && err.message) + '</p><p>Your saved data has not been changed. Try closing and reopening the app.</p></section>';
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ }); });
  }

  // test hook (harmless): lets QA render states headlessly
  window.__qmc = { get state() { return app; }, render: function () { show(ui.view === 'settings' ? 'settings' : 'board'); }, drawCard: drawCard, openBingo: openBingo, openGarden: openGarden, openShare: openShare, openA2HS: openA2HS };
})();
