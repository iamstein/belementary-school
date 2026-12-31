/* The My Scores page (scores.qmd): who is playing, a chart and a table of
   the games played, a spreadsheet file to download or restore, and the
   link to a Google Sheet. The scores themselves are kept by
   games/scores.js. */
(function () {
  'use strict';
  var S = window.Scores;
  var page = document.querySelector('.sc') && document.body;
  if (!S || !page) { return; }

  var q = function (sel) { return page.querySelector(sel); };
  function esc(t) {
    return String(t === null || t === undefined ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- Who is playing ---------- */

  function drawPlayers() {
    var p = S.players();
    var html = '<button type="button" class="sc-pick" data-name="" aria-pressed="' + (p.current === '') + '">No name</button>';
    p.list.forEach(function (n) {
      html += '<span class="sc-player"><button type="button" class="sc-pick" data-name="' + esc(n) +
        '" aria-pressed="' + (p.current === n) + '">' + esc(n) + '</button>' +
        '<button type="button" class="sc-remove" data-name="' + esc(n) + '" aria-label="Take ' + esc(n) +
        ' off the list">×</button></span>';
    });
    q('.sc-players').innerHTML = html;
  }

  q('.sc-players').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) { return; }
    var p = S.players(), n = b.dataset.name;
    if (b.classList.contains('sc-pick')) {
      p.current = n;
    } else if (b.classList.contains('sc-remove')) {
      if (!confirm('Take ' + n + ' off the list? Their scores stay.')) { return; }
      p.list = p.list.filter(function (x) { return x !== n; });
      if (p.current === n) { p.current = ''; }
    }
    S.savePlayers(p);
    drawPlayers();
    drawFilters();
  });

  q('.sc-add').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = q('.sc-add input'), n = input.value.replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!n) { return; }
    var p = S.players();
    if (p.list.indexOf(n) < 0) { p.list.push(n); }
    p.current = n;
    S.savePlayers(p);
    input.value = '';
    drawPlayers();
    drawFilters();
  });

  /* ---------- The games played ---------- */

  var showAll = false;

  /* Whose scores show is remembered on this device, so the page opens on
     them the next time. '*' is everyone and '' is games with no name. */
  var SHOWN = 'scores-shown-1';
  function shownPlayer() {
    try { var v = localStorage.getItem(SHOWN); return v === null ? '*' : v; } catch (e) { return '*'; }
  }

  function filtered() {
    var who = q('.sc-who').value, game = q('.sc-game').value;
    return S.rows().filter(function (r) {
      return (who === '*' || r.player === who) && (game === '*' || r.game === game);
    });
  }

  function drawFilters() {
    var all = S.rows(), who = q('.sc-who'), game = q('.sc-game');
    var wasWho = shownPlayer(), wasGame = game.value || '*';
    var names = S.players().list.slice();
    all.forEach(function (r) { if (r.player && names.indexOf(r.player) < 0) { names.push(r.player); } });
    who.innerHTML = '<option value="*">Everyone</option><option value="">No name</option>' +
      names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('');
    var games = [];
    all.forEach(function (r) { if (games.indexOf(r.game) < 0) { games.push(r.game); } });
    games.sort();
    game.innerHTML = '<option value="*">All games</option>' +
      games.map(function (g) { return '<option value="' + esc(g) + '">' + esc(g) + '</option>'; }).join('');
    who.value = [].some.call(who.options, function (o) { return o.value === wasWho; }) ? wasWho : '*';
    game.value = [].some.call(game.options, function (o) { return o.value === wasGame; }) ? wasGame : '*';
    drawGames();
  }

  page.addEventListener('change', function (e) {
    if (e.target.classList.contains('sc-who')) {
      try { localStorage.setItem(SHOWN, e.target.value); } catch (err) { /* private mode */ }
    }
    if (e.target.classList.contains('sc-who') || e.target.classList.contains('sc-game')) { drawGames(); }
  });

  var CHART_GAMES = 60;   // the most games one chart shows
  var LINE = '#9aa3b2';
  /* A point's color is its game's level, the same on every chart: a
     rainbow, red for level 1 up to violet for level 8, near the home
     page's tiles but with neighbors easier to tell apart. Games with no level are gray. */
  var LEVEL_COLORS = ['#d6293a', '#ee7a1a', '#e5b400', '#4fa32a', '#18a7a7', '#2b7fc4', '#5a45c8', '#b84fb8'];
  var NO_LEVEL = '#7d8594';
  function colorOf(r) {
    var n = measureOf(r.game) === 'level' ? levelNumber(r) : null;
    return n ? LEVEL_COLORS[Math.min(n, LEVEL_COLORS.length) - 1] : NO_LEVEL;
  }
  function levelKey(levels, none) {
    var dot = function (c, words) { return '<span class="sc-key-item"><span class="sc-dot" style="background:' + c + '"></span>' + words + '</span>'; };
    return (levels ? '<span>Level</span>' + LEVEL_COLORS.map(function (c, i) { return dot(c, i + 1); }).join('') : '') +
      (levels && none ? dot(NO_LEVEL, 'No level') : '');
  }

  /* ---------- What a chart shows ----------

     Note Quiz: right answers a minute, which is the notes named a minute
     times the share of them right. The games with levels: the level times
     the share right, so 80% on level 3 is 2.4. Read and Play, whose songs
     have no level: the percent. All are worked out from the kept row, so
     games played before the charts changed are drawn the same way. */

  /* The minutes a Note Quiz game took: the clock's setting, at the end of
     the level, or with no clock the time kept in the details. Games with
     no clock did not keep their time before 2026-12-30, and give null. */
  function minutesOf(r) {
    var m = /(\d+) minutes?$/.exec(r.level);
    if (m) { return Number(m[1]); }
    m = /Time: (\d+):(\d\d)/.exec(r.details);
    var min = m ? Number(m[1]) + Number(m[2]) / 60 : 0;
    return min > 0 ? min : null;
  }

  /* Notes picked by hand in Pitch Quiz count as the highest level whose
     notes are all among them, over at least as many octaves. */
  var WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  var ALL = WHITE.concat(['C♯', 'D♯', 'F♯', 'G♯', 'A♯']);
  var PITCH_LEVELS = [[['C', 'G'], 1], [['C', 'E', 'G'], 1], [['C', 'D', 'E', 'G', 'A'], 1], [WHITE, 1],
    [WHITE, 3], [ALL, 1], [ALL, 3], [ALL, 5]];
  function pitchLevel(r) {
    var notes = r.level.replace(/^Notes /, '').replace(/,.*$/, '').split(' ');
    var o = /Octaves: ([\d, ]+)/.exec(r.settings);
    var octaves = o ? o[1].split(',').length : 1, level = 1;
    PITCH_LEVELS.forEach(function (l, i) {
      if (octaves >= l[1] && l[0].every(function (n) { return notes.indexOf(n) >= 0; })) { level = i + 1; }
    });
    return level;
  }

  /* An exercise of one's own in Sing counts as the level nearest it: one
     or two notes as levels 1 and 2, and longer ones by their kind. */
  function singLevel(r) {
    var m = /^(.*), (\d+) notes?$/.exec(r.level);
    if (!m) { return null; }
    var n = Number(m[2]);
    if (n <= 2) { return n; }
    return { Steps: n < 5 ? 3 : 5, Arpeggio: n < 5 ? 4 : 6, Leaps: 7, 'Any notes': 8 }[m[1]] || null;
  }

  function levelNumber(r) {
    var m = /\blevel (\d+)/i.exec(r.level);
    if (m) { return Number(m[1]); }
    if (r.game === 'Pitch Quiz') { return pitchLevel(r); }
    if (r.game === 'Sing') { return singLevel(r); }
    if (r.game === 'Pitch Slider') {
      return /half steps/.test(r.level) ? 1 : /quarter steps/.test(r.level) ? 2 : /smooth/.test(r.level) ? 3 : null;
    }
    return null;
  }

  var LEVEL_GAMES = ['Pitch Quiz', 'Rhythm Quiz', 'Interval Quiz', 'Chord Quiz', 'Pitch Slider', 'Sing'];
  /* Note Quiz has a chart for each clef, and one for games with both. Its
     level begins with the clef. */
  var CLEF_CHARTS = { Treble: 'treble clef', Bass: 'bass clef', 'Both clefs': 'both clefs' };
  function chartOf(r) {
    var clef = r.game === 'Note Quiz' ? CLEF_CHARTS[r.level.split(',')[0]] : '';
    return clef ? r.game + ', ' + clef : r.game;
  }
  function measureOf(game) {
    return game === 'Note Quiz' ? 'minute' : LEVEL_GAMES.indexOf(game) >= 0 ? 'level' : 'percent';
  }
  var MEASURE_NAMES = { minute: 'Right answers a minute', level: 'Level × share right', percent: 'Percent right' };

  /* The number a chart draws for a game, or null when it has none. */
  function valueOf(r) {
    var kind = measureOf(r.game);
    var share = r.outOf ? Number(r.score) / Number(r.outOf) : Number(r.percent) / 100;
    if (!isFinite(share)) { return null; }
    if (kind === 'percent') { return 100 * share; }
    var times = kind === 'minute' ? minutesOf(r) : levelNumber(r);
    if (!times) { return null; }
    return kind === 'minute' ? Number(r.score) / times : times * share;
  }
  function valueText(v, kind) {
    return kind === 'percent' ? Math.round(v) + '%' : String(Math.round(v * 10) / 10);
  }

  /* The top of a chart: 100 for a percent, and otherwise the first of
     these that the best game fits under. */
  function topOf(values, kind) {
    if (kind === 'percent') { return 100; }
    var most = Math.max.apply(null, values);
    return [1, 2, 4, 6, 8, 10, 20, 30, 40, 60, 80, 100, 200].filter(function (n) { return n >= most; })[0] ||
      Math.ceil(most / 100) * 100;
  }

  /* One small chart for each game: its number for each game played, in
     the order played, from 0 up. Every row given has a number. */
  function chart(list, kind) {
    var shown = list.slice(-CHART_GAMES);
    var top = topOf(shown.map(valueOf), kind);
    var W = 400, H = 150, L = 38, R = 10, T = 10, B = 24;
    var x = function (i) { return shown.length < 2 ? (L + W - R) / 2 : L + i * (W - L - R) / (shown.length - 1); };
    var y = function (v) { return T + (top - v) * (H - T - B) / top; };
    var svg = '<svg class="sc-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' +
      MEASURE_NAMES[kind] + ' for each game, in the order played">';
    [0, top / 2, top].forEach(function (v) {
      svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="sc-grid"/>' +
        '<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="sc-axis">' + valueText(v, kind) + '</text>';
    });
    var pts = shown.map(function (r, i) { return { r: r, x: x(i), y: y(valueOf(r)) }; });
    if (pts.length > 1) {
      svg += '<polyline fill="none" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round" points="' +
        pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>';
    }
    pts.forEach(function (p, i) {
      svg += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="5" fill="' + colorOf(p.r) +
        '" class="sc-point"/>' +
        '<circle class="sc-hit" data-i="' + i + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="12" fill="transparent"/>';
    });
    if (shown.length) {
      svg += '<text x="' + L + '" y="' + (H - 6) + '" class="sc-axis">' + esc(shown[0].date.slice(0, 10)) + '</text>';
      if (shown.length > 1) {
        svg += '<text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" class="sc-axis">' +
          esc(shown[shown.length - 1].date.slice(0, 10)) + '</text>';
      }
    }
    return { svg: svg + '</svg>', rows: shown };
  }

  function average(values) {
    return values.reduce(function (a, n) { return a + n; }, 0) / values.length;
  }

  var charted = [];   // the rows behind each chart, for the tooltips

  function drawGames() {
    var list = filtered();
    var byGame = {};
    list.forEach(function (r) { var g = chartOf(r); (byGame[g] = byGame[g] || []).push(r); });
    var names = Object.keys(byGame).sort();
    charted = [];
    var html = '';
    names.forEach(function (g, k) {
      var rows = byGame[g];
      var kind = measureOf(rows[0].game);
      var drawn = rows.filter(function (r) { return valueOf(r) !== null; });
      var values = drawn.map(valueOf), left = rows.length - drawn.length;
      var c = drawn.length ? chart(drawn, kind) : { svg: '', rows: [] };
      charted.push(c.rows);
      html += '<div class="sc-card" data-k="' + k + '"><h3>' + esc(g) + '</h3>' +
        '<p class="sc-stat">' + rows.length + ' game' + (rows.length === 1 ? '' : 's') +
        (drawn.length ? ' · best ' + valueText(Math.max.apply(null, values), kind) : '') +
        (drawn.length > 1 ? ' · last ' + Math.min(5, drawn.length) + ' average ' +
          valueText(average(values.slice(-5)), kind) : '') +
        (drawn.length > CHART_GAMES ? ' · the chart shows the last ' + CHART_GAMES : '') +
        (left ? ' · ' + left + ' not charted, with no ' + (kind === 'minute' ? 'time' : 'level') + ' kept' : '') + '</p>' +
        '<p class="sc-stat">' + MEASURE_NAMES[kind] + '</p>' + c.svg + '</div>';
    });
    var kinds = names.map(function (g) { return measureOf(byGame[g][0].game); });
    q('.sc-level-key').innerHTML = levelKey(kinds.indexOf('level') >= 0, kinds.some(function (k) { return k !== 'level'; }));
    q('.sc-charts').innerHTML = html ||
      '<p class="sc-empty">No games yet' + (S.rows().length ? ' for this choice' : '') +
      '. Finish a game, such as Note Quiz or Pitch Slider, and it will show here.</p>';
    drawTable(list);
  }

  function drawTable(list) {
    var newest = list.slice().reverse();
    var shown = showAll ? newest : newest.slice(0, 30);
    if (!newest.length) { q('.sc-table').innerHTML = ''; return; }
    q('.sc-table').innerHTML = '<div class="sc-table-wrap"><table><thead><tr><th>Date</th><th>Player</th><th>Game</th>' +
      '<th>Level</th><th>Score</th><th>Stars</th></tr></thead><tbody>' +
      shown.map(function (r) {
        return '<tr title="' + esc(r.settings) + '"><td>' + esc(r.date) + '</td><td>' + esc(r.player || '–') + '</td><td>' +
          esc(r.game) + '</td><td>' + esc(r.level) + '</td><td>' + esc(r.score) + (r.outOf ? ' of ' + esc(r.outOf) : '') +
          '</td><td>' + esc(r.stars) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (newest.length > 30 ? '<button type="button" class="sc-more">' +
        (showAll ? 'Show the newest 30' : 'Show all ' + newest.length) + '</button>' : '');
  }

  page.addEventListener('click', function (e) {
    if (e.target.classList.contains('sc-more')) { showAll = !showAll; drawGames(); }
  });

  /* The tooltip of a point on a chart, on hover or on a tap. */
  var tip = q('.sc-tip');
  function showTip(hit) {
    var card = hit.closest('.sc-card');
    var r = charted[Number(card.dataset.k)][Number(hit.dataset.i)], kind = measureOf(r.game);
    tip.innerHTML = '<b>' + esc(r.date) + '</b><br>' + (r.player ? esc(r.player) + ' · ' : '') +
      (r.level ? esc(r.level) + ' · ' : '') + esc(r.score) + (r.outOf ? ' of ' + esc(r.outOf) : '') +
      ' (' + esc(r.percent) + '%)' + (kind === 'percent' ? '' : '<br><b>' + valueText(valueOf(r), kind) + '</b>' +
        (kind === 'minute' ? ' right a minute' : ': level ' + levelNumber(r) + ' × ' + esc(r.percent) + '%')) + (r.stars ? '<br>' + esc(r.stars) : '');
    tip.hidden = false;
    var at = hit.getBoundingClientRect();
    var left = at.left + at.width / 2 - tip.offsetWidth / 2;
    tip.style.left = Math.max(4, Math.min(window.innerWidth - tip.offsetWidth - 4, left)) + 'px';
    tip.style.top = Math.max(4, at.top - tip.offsetHeight - 6) + 'px';
  }
  page.addEventListener('pointerover', function (e) {
    if (e.target.classList && e.target.classList.contains('sc-hit')) { showTip(e.target); }
  });
  page.addEventListener('pointerdown', function (e) {
    if (e.target.classList && e.target.classList.contains('sc-hit')) { showTip(e.target); }
    else { tip.hidden = true; }
  });
  window.addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });
  page.addEventListener('pointerout', function (e) {
    if (e.target.classList && e.target.classList.contains('sc-hit') && e.pointerType === 'mouse') { tip.hidden = true; }
  });

  /* ---------- A spreadsheet file ---------- */

  var HEADS = ['Date', 'Player', 'Game', 'Level', 'Score', 'Out of', 'Percent', 'Stars', 'Settings', 'Details', 'Id'];

  function csvCell(v) {
    v = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@]/.test(v)) { v = "'" + v; }
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function csv() {
    return '\ufeff' + [HEADS].concat(S.rows().map(function (r) {
      return S.COLUMNS.map(function (c) { return r[c]; });
    })).map(function (line) { return line.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  /* A CSV file's lines as lists of cells, quotes and all. */
  function parseCsv(text) {
    text = text.replace(/^\ufeff/, '');
    var out = [], row = [], cell = '', quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') { quoted = false; }
        else { cell += ch; }
      } else if (ch === '"') { quoted = true; }
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') { i++; }
        row.push(cell); out.push(row); row = []; cell = '';
      } else { cell += ch; }
    }
    if (cell || row.length) { row.push(cell); out.push(row); }
    return out;
  }

  function say(sel, text) { q(sel).textContent = text; }

  q('.sc-download').addEventListener('click', function () {
    var blob = new Blob([csv()], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'belementary-scores-' + S.makeRow({}).date.slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    try { localStorage.setItem('scores-copied-1', String(Date.now())); } catch (e) { /* private mode */ }
    drawCopyNote();
  });

  q('.sc-restore').addEventListener('click', function () { q('.sc-file').click(); });
  q('.sc-file').addEventListener('change', function (e) {
    var f = e.target.files[0];
    e.target.value = '';
    if (!f) { return; }
    f.text().then(function (text) {
      var lines = parseCsv(text);
      var heads = (lines.shift() || []).map(function (h) { return h.trim(); });
      var at = HEADS.map(function (h) { return heads.indexOf(h); });
      if (at[0] < 0 || at[2] < 0) { say('.sc-copy-say', 'That file is not a My Scores spreadsheet.'); return; }
      var rows = lines.filter(function (l) { return l.length > 1; }).map(function (l) {
        var r = {};
        S.COLUMNS.forEach(function (c, i) {
          var v = at[i] < 0 ? '' : (l[at[i]] || '');
          if (/^'[=+\-@]/.test(v)) { v = v.slice(1); }
          r[c] = c === 'score' || c === 'outOf' || c === 'percent' ? (v === '' ? '' : Number(v)) : v;
        });
        if (!r.id) { r.id = S.newId(); }
        return r;
      });
      var n = S.add(rows);
      say('.sc-copy-say', n + ' game' + (n === 1 ? '' : 's') + ' added from the file' +
        (rows.length > n ? ', and ' + (rows.length - n) + ' that were here already left as they were.' : '.'));
      drawFilters();
    });
  });

  q('.sc-delete').addEventListener('click', function () {
    var n = S.rows().length;
    if (!n || !confirm('Delete all ' + n + ' scores on this device? ' + (S.sheet()
      ? 'The Google Sheet keeps its lines, and this page will copy them back. To delete them for good, delete them in the sheet first.'
      : 'Download a copy first if you want to keep them.'))) { return; }
    S.saveRows([]);
    say('.sc-copy-say', 'The scores on this device are deleted.');
    drawFilters();
  });

  function drawCopyNote() {
    var at = Number(localStorage.getItem('scores-copied-1')) || 0, n = S.rows().length;
    var text = '';
    if (n && !at) { text = 'No copy has been downloaded on this device yet.'; }
    else if (n && Date.now() - at > 30 * 864e5) { text = 'The last copy was downloaded more than a month ago.'; }
    say('.sc-copy-note', text);
  }

  /* ---------- The Google Sheet ---------- */

  function drawSheet() {
    var s = S.sheet();
    q('.sc-url').value = s ? s.url : '';
    q('.sc-key').value = s ? s.key : '';
    q('.sc-sheet-on').hidden = !s;
    drawState();
    q('.sc-invite-link').value = s ? Scores.HOME + 'scores.html#sheet=' + encodeURIComponent(s.url) +
      '&key=' + encodeURIComponent(s.key) : '';
  }
  function drawState() {
    var n = S.unsent();
    say('.sc-sheet-state', S.sheet()
      ? 'This device sends each finished game to your Google Sheet, and shows the games in it.' + (n ? ' ' + n + (n === 1 ? ' game is' : ' games are') + ' waiting to be sent.' : '')
      : 'This device keeps its scores to itself. No Google Sheet is set up here.');
  }
  document.addEventListener('scores-sent', drawState);

  /* Copies the sheet's games here and draws them, saying how it went above
     the charts. */
  function getSheet() {
    var at = '.sc-sheet-get';
    if (!S.sheet()) { say(at, ''); return; }
    say(at, 'Getting the games in your Google Sheet…');
    S.fetchSheet().then(function (a) {
      if (!a) { say(at, ''); return; }
      if (a.ok) {
        say(at, a.added ? a.added + ' game' + (a.added === 1 ? '' : 's') + ' added from your Google Sheet.'
          : 'Up to date with your Google Sheet.');
        if (a.added) { drawFilters(); drawCopyNote(); }
      } else if (a.old) {
        q(at).innerHTML = 'These are only the games played on this device. To show every game in your Google Sheet, ' +
          'its script needs the newer version: see <a href="#update-the-script">Update the Script</a>.';
      } else if (a.error === 'unconfirmed' || a.error === 'unreadable') {
        say(at, 'Your Google Sheet did not answer, so these are the games on this device. Check the link below.');
      } else { say(at, result(a)); }
    }, function () { say(at, 'Your Google Sheet could not be reached, so these are the games on this device.'); });
  }

  var UNSURE = 'Google did not confirm that this arrived. Any games stay here, waiting to be sent again. ' +
    'See If Scores Do Not Arrive, below.';
  function result(answer) {
    if (!answer) { return 'No Google Sheet is set up.'; }
    if (answer.error === 'unconfirmed') { return UNSURE; }
    if (answer.ok === false) {
      return answer.error === 'wrong secret word'
        ? 'The sheet turned it away: the secret word here is not the one in the script.'
        : 'The sheet turned it away: ' + answer.error;
    }
    if (answer.ok) { return 'Done. The sheet added ' + answer.added + ' line' + (answer.added === 1 ? '' : 's') + '.'; }
    return UNSURE;
  }

  q('.sc-sheet-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var url = q('.sc-url').value.trim(), key = q('.sc-key').value.trim();
    if (!S.setSheet(url, key)) {
      say('.sc-sheet-say', 'That is not the link of a Google Apps Script web app. It starts with ' +
        'https://script.google.com/macros/s/ and ends with /exec.');
      return;
    }
    say('.sc-sheet-say', key === '' || key === 'change-me'
      ? 'Saved, but choose a secret word of your own, in the script and here.'
      : 'Saved. Press Send a test line to check it.');
    drawSheet();
    getSheet();
  });

  q('.sc-test').addEventListener('click', function () {
    say('.sc-sheet-say', 'Sending…');
    S.sendTest().then(function (a) { say('.sc-sheet-say', result(a)); },
      function () { say('.sc-sheet-say', 'It could not be sent. Check the link, and that this device is online.'); });
  });

  q('.sc-send-all').addEventListener('click', function () {
    var n = S.rows().length;
    if (!n) { say('.sc-sheet-say', 'There are no games on this device to send.'); return; }
    say('.sc-sheet-say', 'Sending ' + n + ' game' + (n === 1 ? '' : 's') + '…');
    S.send(true).then(function (a) { say('.sc-sheet-say', result(a)); drawSheet(); },
      function () { say('.sc-sheet-say', 'They could not be sent. Check that this device is online.'); });
  });

  q('.sc-stop').addEventListener('click', function () {
    if (!confirm('Stop sending scores from this device to the Google Sheet? The sheet keeps what it has.')) { return; }
    S.setSheet(null);
    var rows = S.rows();
    rows.forEach(function (r) { delete r.sent; });
    S.saveRows(rows);
    say('.sc-sheet-say', 'This device no longer sends scores.');
    drawSheet();
  });

  q('.sc-copy-link').addEventListener('click', function () {
    var input = q('.sc-invite-link');
    input.select();
    var done = function () { say('.sc-sheet-say', 'The setup link is copied. Send it only to people you trust with the sheet.'); };
    if (navigator.clipboard) { navigator.clipboard.writeText(input.value).then(done, function () {}); }
    else { try { document.execCommand('copy'); done(); } catch (e) { /* select it by hand */ } }
  });

  /* A setup link, scores.html#sheet=…&key=…, offers to send this device's
     scores to that sheet. The link stays out of the address afterward. */
  (function () {
    var m = location.hash.match(/^#sheet=([^&]+)&key=(.*)$/);
    if (!m) { return; }
    history.replaceState(null, '', location.pathname + location.search);
    var url = decodeURIComponent(m[1]), key = decodeURIComponent(m[2]);
    if (!S.SCRIPT_URL.test(url)) { return; }
    var box = q('.sc-invite');
    box.hidden = false;
    box.querySelector('.sc-invite-yes').addEventListener('click', function () {
      S.setSheet(url, key);
      box.hidden = true;
      say('.sc-sheet-say', 'This device now sends each finished game to the Google Sheet.');
      drawSheet();
      getSheet();
      var sec = document.querySelector('.sc-sheet-section');
      if (sec) { sec.scrollIntoView({ block: 'start' }); }
    });
    box.querySelector('.sc-invite-no').addEventListener('click', function () { box.hidden = true; });
  })();

  drawPlayers();
  drawFilters();
  drawCopyNote();
  drawSheet();
  getSheet();
})();
