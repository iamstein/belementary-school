/* How each note is going, for Note Quiz and Pitch Quiz: every first answer
   is kept as a try, on this device only, and a note's newest tries say
   whether it needs practice. The rules load in Node without a browser.

   A try is { at, said, right, ms, session, how }: when, what was answered,
   whether it was right, how long it took in milliseconds (null when the
   page was out of sight), which game it was in, and how that game was
   played. A player's tries are lists by note, oldest first. */
(function () {
  'use strict';

  var RULES = {
    recent: 20,        // the newest tries of a note that count
    kept: 50,          // the newest tries of a note that are kept
    enoughTimes: 3,    // right answers needed before a note's speed counts
    unknownSpeed: 0.5, // the speed score until then
    slowest: 2,        // this many times the player's usual time scores 1
    minTries: 3,       // fewer tries than this and a note is not judged
    weakRight: 0.7,    // below this share right, or
    weakSpeed: 0.75,   //   above this speed score, a note needs practice
    solidRight: 0.9,   // from this share right, and
    solidSpeed: 0.35   //   up to this speed score, a note is solid
  };
  var STATUS = { weak: 'Needs practice', fair: 'Getting there', solid: 'Solid', 'new': 'Not enough tries yet' };

  function clamp(x) { return Math.max(0, Math.min(1, x)); }
  function median(list) {
    if (!list.length) { return null; }
    var s = list.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* A note's newest tries added up: how many, how many right, and the
     middle time of the right ones, or null with too few to say. */
  function sumUp(tries) {
    var last = (tries || []).slice(-RULES.recent);
    var right = last.filter(function (t) { return t.right; });
    var times = right.map(function (t) { return t.ms; }).filter(function (ms) { return ms !== null; });
    return { tries: last.length, right: right.length,
             ms: times.length >= RULES.enoughTimes ? median(times) : null };
  }

  /* The time a note is measured against: the player's usual time, the
     middle one of their notes' own times, so a slow note that comes up
     often does not pull it up; but never less than fastEnough, the
     game's own time that is quick enough for any note (in milliseconds).
     A note named within it is never slow, however quick the others are. */
  function usualTime(tries, fastEnough) {
    var usual = median(Object.keys(tries).map(function (k) { return sumUp(tries[k]).ms; })
      .filter(function (ms) { return ms !== null; }));
    return usual === null ? null : Math.max(usual, fastEnough || 0);
  }

  /* 0 for a note named in the usual time or faster, 1 for slowest times
     as long or more. */
  function speedScore(ms, usual) {
    if (ms === null || !usual) { return RULES.unknownSpeed; }
    return clamp((ms / usual - 1) / (RULES.slowest - 1));
  }

  function statusOf(sum, usual) {
    if (sum.tries < RULES.minTries) { return 'new'; }
    var share = sum.right / sum.tries, slow = speedScore(sum.ms, usual);
    if (share < RULES.weakRight || (sum.ms !== null && slow > RULES.weakSpeed)) { return 'weak'; }
    return share >= RULES.solidRight && (sum.ms === null || slow <= RULES.solidSpeed) ? 'solid' : 'fair';
  }

  /* ---- Tricky notes ----

     Practicing them brings a player's notes by chance, the ones they miss
     or are slow to name more often than the rest. */
  var TRICKY = {
    error: 0.6,       // the weights of misses and of slowness, adding to 1
    speed: 0.4,
    even: 0.4         // the share of the choice left as an even mix
  };

  /* How tricky a note is, from 0 to 1. The added 2 and 4 keep a note with
     few tries near the middle. */
  function difficulty(sum, usual) {
    var error = 1 - (sum.right + 2) / (sum.tries + 4);
    return TRICKY.error * error + TRICKY.speed * speedScore(sum.ms, usual);
  }

  /* Gives each note of a list its chance of coming up, from its share of
     an even mix (even) and how tricky it is (hard): part of the choice is
     the even mix, and the rest is shared out by how tricky each note is.
     The chances add up to 1. */
  function setChances(list) {
    var total = list.reduce(function (a, c) { return a + c.hard; }, 0);
    list.forEach(function (c) { c.chance = TRICKY.even * c.even + (1 - TRICKY.even) * c.hard / total; });
    return list;
  }

  /* One of a list, drawn by those chances. */
  function draw(list, rng) {
    var x = (rng || Math.random)() * list.reduce(function (a, c) { return a + c.chance; }, 0);
    for (var i = 0; i < list.length - 1; i++) {
      x -= list[i].chance;
      if (x < 0) { break; }
    }
    return list[i];
  }

  /* A note's numbers in words, after its name. */
  function describe(sum, usual) {
    if (!sum.tries) { return 'no tries yet.'; }
    return STATUS[statusOf(sum, usual)].toLowerCase() + '. Right on ' + sum.right + ' of the last ' +
      (sum.tries === 1 ? 'try' : sum.tries + ' tries') +
      (sum.ms === null ? '' : ', usually in ' + (sum.ms / 1000).toFixed(1) + ' seconds') + '.';
  }

  /* ---- Keeping them ---- */

  function player() { return window.Scores ? window.Scores.players().current : ''; }

  /* A game's tries, under its own name in the browser's storage: by
     player, then by note, each try as a short list to save room. A
     player's name goes in with a mark in front, so none is a word of the
     language's own. */
  function store(name) {
    function readAll() {
      try {
        var all = JSON.parse(localStorage.getItem(name));
        return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
      } catch (e) { return {}; }
    }
    function writeAll(all) { try { localStorage.setItem(name, JSON.stringify(all)); } catch (e) { /* private mode */ } }
    function slot() { return '@' + player(); }
    return {
      read: function () {
        var mine = readAll()[slot()] || {}, out = {};
        Object.keys(mine).forEach(function (k) {
          if (!Array.isArray(mine[k])) { return; }
          out[k] = mine[k].map(function (t) {
            return { at: t[0], said: t[1], right: t[2] === 1, ms: t[3], session: t[4], how: t[5] };
          });
        });
        return out;
      },
      add: function (key, t) {
        var all = readAll(), mine = all[slot()] = all[slot()] || {};
        var list = Array.isArray(mine[key]) ? mine[key] : [];
        list.push([Date.now(), t.said, t.right ? 1 : 0, t.ms, t.session, t.how]);
        mine[key] = list.slice(-RULES.kept);
        writeAll(all);
      },
      clear: function () {
        var all = readAll();
        delete all[slot()];
        writeAll(all);
      }
    };
  }

  /* Times one note at a time. A time does not count once the page has
     been out of sight. */
  function timer() {
    var from = null;
    document.addEventListener('visibilitychange', function () { if (document.hidden) { from = null; } });
    return {
      start: function () { from = document.hidden ? null : performance.now(); },
      read: function () { return from === null ? null : Math.round(performance.now() - from); }
    };
  }

  /* The button that clears a player's notes. */
  function clearLabel() {
    return 'Clear ' + (player() ? player().replace(/&/g, '&amp;').replace(/</g, '&lt;') + '’s notes' : 'these notes');
  }

  var api = { RULES: RULES, STATUS: STATUS, sumUp: sumUp, usualTime: usualTime, speedScore: speedScore,
              statusOf: statusOf, TRICKY: TRICKY, difficulty: difficulty, setChances: setChances, draw: draw, describe: describe, player: player, store: store, timer: timer,
              clearLabel: clearLabel };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.NoteTries = api;
})();
