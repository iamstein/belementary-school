/* Scores kept across the games, for the My Scores page (scores.qmd).

   Each finished game adds a row, kept in this browser's local storage on
   this device: when, who was playing, the game, its level and settings,
   the score and the stars. Nothing is sent anywhere unless someone using
   this device has set up their own Google Sheet on My Scores; then each
   new row is also sent to the web-app link of the little script in that
   sheet, which adds it as a line, and My Scores reads the sheet's rows
   back, so games from every device are charted. The site never sees the
   rows.

   A game calls, when a game ends:
     Scores.record({ game, level, score, outOf, stars, details, settings })
   when a new game begins:
     Scores.started()
   and once, when its page is set up:
     Scores.bar(element)   // "Playing as …" and a link, under the element
   Scores.describe(optionsBlock) turns a game's Settings into words. */
(function () {
  'use strict';
  if (window.Scores) { return; }

  var ROWS = 'scores-rows-1';        // every row, oldest first
  var PLAYERS = 'scores-players-1';  // { list: [names], current: name or '' }
  var SHEET = 'scores-sheet-1';      // { url, key } of the Google Sheet's script
  var MAX_ROWS = 5000;

  function load(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }
  function store(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; }
  }

  function rows() { var r = load(ROWS, []); return Array.isArray(r) ? r : []; }
  function saveRows(list) {
    if (list.length > MAX_ROWS) { list = list.slice(list.length - MAX_ROWS); }
    return store(ROWS, list);
  }

  function players() {
    var p = load(PLAYERS, null);
    if (!p || !Array.isArray(p.list)) { p = { list: [], current: '' }; }
    if (p.list.indexOf(p.current) < 0) { p.current = ''; }
    return p;
  }
  function savePlayers(p) { store(PLAYERS, p); drawBars(); }

  /* The link of a Google Apps Script web app, and nothing else, so a
     setup link cannot send scores to some other site. */
  var SCRIPT_URL = /^https:\/\/script\.google\.com\/(macros|a\/macros\/[\w.-]+)\/s\/[\w-]+\/exec$/;
  function sheet() {
    var s = load(SHEET, null);
    return s && typeof s.url === 'string' && SCRIPT_URL.test(s.url) ? s : null;
  }
  /* Sets the sheet's link and secret word, or forgets them with url null.
     Returns false for a link that is not an Apps Script web app's. */
  function setSheet(url, key) {
    if (url === null) {
      try { localStorage.removeItem(SHEET); } catch (e) { /* private mode */ }
      return true;
    }
    url = String(url).trim();
    if (!SCRIPT_URL.test(url)) { return false; }
    store(SHEET, { url: url, key: String(key || '').trim() });
    return true;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dateText(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* Asks the browser, once, to keep the scores when it clears space. */
  function keepStorage() {
    try {
      if (navigator.storage && navigator.storage.persist && !load('scores-persist-asked', false)) {
        store('scores-persist-asked', true);
        navigator.storage.persist();
      }
    } catch (e) { /* not offered */ }
  }

  function makeRow(o, when) {
    var outOf = Number(o.outOf) || 0, score = Number(o.score) || 0;
    return {
      id: newId(),
      date: dateText(when || new Date()),
      player: o.player !== undefined ? String(o.player) : players().current,
      game: String(o.game || ''),
      level: String(o.level || ''),
      score: Math.round(score * 10) / 10,
      outOf: outOf,
      percent: outOf ? Math.round(100 * score / outOf) : '',
      stars: String(o.stars || ''),
      settings: String(o.settings || ''),
      details: String(o.details || '')
    };
  }

  function record(o) {
    var row = makeRow(o);
    if (sheet()) { row.sent = false; }
    var list = rows();
    list.push(row);
    var ok = saveRows(list);
    keepStorage();
    lastSaved = ok ? row : null;
    drawBars();
    send().catch(function () { /* tried again later */ });
    return row;
  }

  /* Rows from elsewhere (a restored file, a game's older history), kept
     unless a row with the same id is here already. Returns how many were
     new. */
  function add(more) {
    var list = rows(), have = {};
    list.forEach(function (r) { have[r.id] = true; });
    var n = 0;
    more.forEach(function (r) {
      if (!r || !r.id || have[r.id]) { return; }
      have[r.id] = true;
      list.push(r);
      n++;
    });
    list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    saveRows(list);
    return n;
  }

  /* ---------- The Google Sheet ---------- */

  var COLUMNS = ['date', 'player', 'game', 'level', 'score', 'outOf', 'percent', 'stars', 'settings',
    'details', 'id'];
  function plain(r) {
    var o = {};
    COLUMNS.forEach(function (c) { o[c] = r[c] === null || r[c] === undefined ? '' : r[c]; });
    return o;
  }

  /* What post gives when it cannot tell whether the rows arrived: Google
     answered with a page of its own, such as an error or a sign-in, or
     the browser would not let the answer be read. */
  var UNCONFIRMED = { ok: false, error: 'unconfirmed' };

  /* Posts rows to the sheet's script as plain text, which the browser
     sends without asking the script's permission first. Resolves with the
     script's answer, or UNCONFIRMED when it could not be read; rejects
     when the rows could not be sent. */
  function post(s, list, read) {
    var body = JSON.stringify({ key: s.key, rows: list.map(plain), read: !!read });
    var opts = { method: 'POST', body: body, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow' };
    return fetch(s.url, opts).then(function (res) {
      return res.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { return UNCONFIRMED; }
      });
    }, function () {
      /* A browser that will not let the page read the answer still sends
         the rows this way; the script skips any it has already. */
      opts.mode = 'no-cors';
      return fetch(s.url, opts).then(function () { return UNCONFIRMED; });
    });
  }

  var sending = null, stuck = false;   // stuck: the last send was not confirmed
  /* A send is over: the lines under the games and on My Scores follow. */
  function settled(ok, reading) {
    if (!reading) { sending = null; }
    stuck = !ok;
    drawBars();
    document.dispatchEvent(new Event('scores-sent'));
  }
  function markSent(ids) {
    var now = rows();
    now.forEach(function (r) { if (ids[r.id]) { r.sent = true; } });
    saveRows(now);
  }
  /* Sends the rows not yet sent, or every row with all. Only an answer
     from the script that it has them marks them as sent; otherwise they
     wait, and go again the next time. Resolves with the script's answer,
     or null with no sheet set. */
  function send(all) {
    var s = sheet();
    if (!s) { return Promise.resolve(null); }
    if (sending) { return sending; }
    /* Games from before the sheet was set up wait too, once they are asked for. */
    if (all) { saveRows(rows().map(function (r) { if (!r.sent) { r.sent = false; } return r; })); }
    var list = rows().filter(function (r) { return all || r.sent === false; });
    if (!list.length) { return Promise.resolve({ ok: true, added: 0 }); }
    var ids = {};
    list.forEach(function (r) { ids[r.id] = true; });
    sending = post(s, list).then(function (answer) {
      var ok = !!answer && answer.ok === true;
      if (ok) { markSent(ids); }
      settled(ok);
      return answer;
    }, function (err) {
      settled(false);
      throw err;
    });
    return sending;
  }

  /* Sends one row marked as a test, kept nowhere on this device. */
  function sendTest() {
    var s = sheet();
    if (!s) { return Promise.resolve(null); }
    return post(s, [makeRow({ game: 'Test', details: 'A test from My Scores. Delete this line.' })]);
  }

  /* Copies the sheet's rows that are not on this device to it. Resolves
     with { ok, added } for the rows new here, with old: true when the
     script in the sheet is from before 2026-12-31 and cannot be read, or
     null with no sheet set. */
  function fetchSheet() {
    var s = sheet();
    if (!s) { return Promise.resolve(null); }
    return post(s, [], true).then(function (a) {
      if (!a || a.ok !== true) { return a && a.ok === false ? a : { ok: false, error: 'unreadable' }; }
      if (!Array.isArray(a.rows)) { return { ok: false, old: true }; }
      var more = a.rows.filter(function (r) { return r && r.game && r.game !== 'Test'; }).map(function (r) {
        var o = plain(r);
        COLUMNS.forEach(function (c) {
          var number = c === 'score' || c === 'outOf' || c === 'percent';
          o[c] = number ? (o[c] === '' ? '' : Number(o[c])) : String(o[c]);
        });
        o.sent = true;
        return o;
      });
      /* Rows waiting here that are in the sheet after all have arrived. */
      var there = {};
      more.forEach(function (r) { there[r.id] = true; });
      if (rows().some(function (r) { return r.sent === false && there[r.id]; })) {
        markSent(there);
        settled(!unsent(), true);
      }
      return { ok: true, added: add(more) };
    });
  }

  function unsent() { return rows().filter(function (r) { return r.sent === false; }).length; }

  /* ---------- The settings of a game, in words ---------- */

  /* Each row of a Settings block as "Name: choice", from the buttons
     pressed and the menus chosen. Rows that are hidden are left out. */
  function describe(opts) {
    if (!opts) { return ''; }
    var out = [];
    opts.querySelectorAll('[role="group"]').forEach(function (g) {
      if (g.hidden || g.closest('[hidden]')) { return; }
      var copy = g.cloneNode(true);
      var sel = g.querySelectorAll('select');
      copy.querySelectorAll('select').forEach(function (s, i) {
        var o = sel[i].options[sel[i].selectedIndex];
        s.replaceWith(document.createTextNode(' ' + (o ? o.textContent : '') + ' '));
      });
      copy.querySelectorAll('button').forEach(function (b) {
        if (b.getAttribute('aria-pressed') !== 'true') { b.remove(); return; }
        b.replaceWith(document.createTextNode('\u0001' + b.textContent.trim() + '\u0001'));
      });
      var name = g.getAttribute('aria-label') || '';
      var label = copy.querySelector('[class$="-label"]');
      if (label) { name = label.textContent.trim() || name; label.remove(); }
      /* Buttons pressed side by side, such as several notes, are listed
         with commas. */
      var value = copy.textContent.replace(/\u0001\s*\u0001/g, ', ').replace(/\u0001/g, ' ')
        .replace(/\s+/g, ' ').trim();
      if (value) { out.push(name + ': ' + value); }
    });
    return out.join('; ');
  }

  /* ---------- "Playing as" under each game ---------- */

  var bars = [], lastSaved = null;
  /* The site's home, from where this script was loaded. */
  var HOME = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/games\/scores\.js(\?.*)?$/, '') : '/';
  })();

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function drawBars() {
    var p = players();
    bars.forEach(function (bar) {
      var html = '';
      if (p.list.length) {
        html += '<label>Playing as <select class="scores-who">' +
          ['<option value="">No name</option>'].concat(p.list.map(function (n) {
            return '<option value="' + esc(n) + '"' + (n === p.current ? ' selected' : '') + '>' +
              esc(n) + '</option>';
          })).join('') + '</select></label> · ';
      }
      html += '<a href="' + HOME + 'scores.html">My Scores</a>';
      if (lastSaved) { html += ' <span class="scores-tick">✓ This game is saved there.</span>'; }
      var n = stuck && sheet() ? unsent() : 0;
      if (n) {
        html += '<br>' + n + (n === 1 ? ' game has' : ' games have') + ' not reached your Google Sheet yet. ' +
          '<a href="' + HOME + 'scores.html#if-scores-do-not-arrive">What to check</a>';
      }
      bar.innerHTML = html;
    });
  }

  function bar(after) {
    if (!after || !after.parentNode) { return; }
    var p = document.createElement('p');
    p.className = 'scores-bar';
    after.parentNode.insertBefore(p, after.nextSibling);
    p.addEventListener('change', function (e) {
      if (!e.target.classList.contains('scores-who')) { return; }
      var pl = players();
      pl.current = e.target.value;
      savePlayers(pl);
    });
    bars.push(p);
    drawBars();
  }

  /* A game says a new game has begun, and the tick goes. */
  function started() { if (lastSaved) { lastSaved = null; drawBars(); } }

  /* Rows that could not be sent before go when a page opens or the
     device comes back online. */
  window.addEventListener('online', function () { send().catch(function () {}); });
  setTimeout(function () { send().catch(function () {}); }, 2000);

  window.Scores = {
    record: record, add: add, makeRow: makeRow, newId: newId, rows: rows, saveRows: saveRows,
    players: players, savePlayers: savePlayers, sheet: sheet, setSheet: setSheet,
    send: send, sendTest: sendTest, fetchSheet: fetchSheet, unsent: unsent, describe: describe, bar: bar,
    started: started, COLUMNS: COLUMNS, HOME: HOME, SCRIPT_URL: SCRIPT_URL
  };
})();
