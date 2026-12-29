/* Harmonics Overview: a small moving picture of each instrument's wave, and
   one chart that lines up every instrument's partials. Each picture shows
   the instrument's lowest partial and one higher one added together, slowed
   right down, so you can see the shape it makes: a line for the string,
   the pipe and the bar, a surface for the drum and the gong, and the rim
   for the bell. With reduced motion asked for, the pictures hold still. */
(function () {
  'use strict';

  var COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
                '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
  /* Each step above C, spelled as music spells it: the ♭7th is B♭. */
  var NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var SLOW = 0.35;   // turns a second for the lowest partial
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function besselJ(m, x) {
    var sum = 0, term = Math.pow(x / 2, m);
    for (var i = 1; i <= m; i++) { term /= i; }
    for (var k = 0; k < 30; k++) {
      sum += term;
      term *= -(x * x / 4) / ((k + 1) * (k + 1 + m));
    }
    return sum;
  }

  /* A free bar's shape: a marimba bar's, worked out in bar-shapes.js as on
     the Bar Harmonics page, or a plain bar's if that file is missing. */
  function barShape(beta) {
    var sigma = (Math.cosh(beta) - Math.cos(beta)) / (Math.sinh(beta) - Math.sin(beta));
    var f = function (x) { var b = beta * x; return Math.cosh(b) + Math.cos(b) - sigma * (Math.sinh(b) + Math.sin(b)); };
    var most = 0;
    for (var i = 0; i <= 200; i++) { most = Math.max(most, Math.abs(f(i / 200))); }
    return function (x) { return f(x) / most; };
  }
  function sampled(list) {
    var last = list.length - 1;
    return function (x) {
      var i = Math.max(0, Math.min(last, x * last)), j = Math.min(last - 1, Math.floor(i)), f = i - j;
      return list[j] * (1 - f) + list[j + 1] * f;
    };
  }
  var MARIMBA = typeof BAR_SHAPES !== 'undefined' ? BAR_SHAPES.marimba : null;
  var BAR1 = MARIMBA ? sampled(MARIMBA.shapes[0]) : barShape(4.7300);
  var BAR2 = MARIMBA ? sampled(MARIMBA.shapes[1]) : barShape(7.8532);
  var CORDS = [0.224, 0.776];
  if (MARIMBA) {
    CORDS = [];
    for (var ci = 1; ci < MARIMBA.shapes[0].length; ci++) {
      var ca = MARIMBA.shapes[0][ci - 1], cb = MARIMBA.shapes[0][ci];
      if (ca * cb < 0) { CORDS.push((ci - 1 + ca / (ca - cb)) / (MARIMBA.shapes[0].length - 1)); }
    }
  }

  function noteColor(ratio) {
    var steps = Math.round(12 * Math.log(ratio) / Math.LN2);
    return COLORS[((steps % 12) + 12) % 12];
  }

  /* ---------- The pictures ---------- */

  function line(c, W, f, y0, amp, x0, x1) {
    c.beginPath();
    for (var i = 0; i <= 120; i++) {
      var s = i / 120, x = x0 + s * (x1 - x0), y = y0 - amp * f(s);
      if (i === 0) { c.moveTo(x, y); } else { c.lineTo(x, y); }
    }
  }

  var DRAW = {
    /* A string held at both ends: partials 1 and 3 and the two added up. */
    string: function (c, W, H, t) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 3 * SLOW * t);
      var x0 = W * 0.08, x1 = W * 0.92, y0 = H / 2, amp = H * 0.28;
      c.fillStyle = Shade('#6b4226', '#a87850');
      c.fillRect(x0 - 6, y0 - 16, 6, 32);
      c.fillRect(x1, y0 - 16, 6, 32);
      c.lineWidth = 2;
      c.strokeStyle = COLORS[0];
      line(c, W, function (s) { return 0.7 * a * Math.sin(Math.PI * s); }, y0, amp, x0, x1);
      c.stroke();
      c.strokeStyle = COLORS[7];
      line(c, W, function (s) { return 0.3 * b * Math.sin(3 * Math.PI * s); }, y0, amp, x0, x1);
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = Shade('#3b2314', '#f3d7c7');
      line(c, W, function (s) { return 0.7 * a * Math.sin(Math.PI * s) + 0.3 * b * Math.sin(3 * Math.PI * s); }, y0, amp, x0, x1);
      c.stroke();
    },
    /* An open pipe: its air as dots, sliding along the tube. */
    pipe: function (c, W, H, t) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 2 * SLOW * t);
      var x0 = W * 0.06, x1 = W * 0.94, top = H * 0.3, h = H * 0.4, len = x1 - x0;
      c.fillStyle = '#c9ccd1';
      c.fillRect(x0 - 3, top - 4, len + 6, h + 8);
      c.fillStyle = '#f6efe2';
      c.fillRect(x0, top, len, h);
      c.fillStyle = '#2b7fc4';
      var cols = 34;
      for (var i = 0; i <= cols; i++) {
        var s = i / cols, push = 0.7 * a * Math.cos(Math.PI * s) + 0.3 * b * Math.cos(2 * Math.PI * s) / 2;
        var x = x0 + s * len + len * 0.06 * push;
        if (x < x0 + 1 || x > x1 + 4) { continue; }
        for (var r = 0; r < 4; r++) {
          c.beginPath();
          c.arc(x, top + h * (r + 0.5) / 4, 1.8, 0, 2 * Math.PI);
          c.fill();
        }
      }
    },
    /* A marimba bar on its cords: partials 1 and 2 added up. */
    bar: function (c, W, H, t) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 4 * SLOW * t);
      var x0 = W * 0.06, x1 = W * 0.94, y0 = H * 0.42, amp = H * 0.2;
      var f = function (s) { return 0.75 * a * BAR1(s) + 0.25 * b * BAR2(s); };
      c.strokeStyle = Shade('#8a6a4a', '#b0906e');
      c.lineWidth = 2;
      CORDS.forEach(function (s) {
        c.beginPath();
        c.moveTo(x0 + s * (x1 - x0), y0);
        c.lineTo(x0 + s * (x1 - x0), H * 0.95);
        c.stroke();
      });
      line(c, W, f, y0, amp, x0, x1);
      c.lineCap = 'butt';
      c.strokeStyle = '#7a4a22';
      c.lineWidth = 15;
      c.stroke();
      c.strokeStyle = '#c98a4b';
      c.lineWidth = 12;
      c.stroke();
    },
    /* A drumhead from above: lighter where it moves up, darker down. */
    drum: function (c, W, H, t, cache) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 1.59 * SLOW * t);
      face(c, W, H, cache, [236, 222, 192], [255, 253, 244], [150, 122, 84], '#b5362b', function (r, th) {
        return 0.6 * a * besselJ(0, 2.4048 * r) + 0.5 * b * besselJ(1, 3.8317 * r) / 0.582 * Math.cos(th);
      });
    },
    /* A gong from the front, free at its edge. */
    gong: function (c, W, H, t, cache) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 1.73 * SLOW * t);
      face(c, W, H, cache, [196, 146, 72], [255, 238, 184], [86, 52, 20], null, function (r, th) {
        return 0.7 * a * r * r * Math.cos(2 * th) + 0.4 * b * besselJ(0, 2.405 * r / 0.68);
      });
    },
    /* A bell from below: its rim bends into 4 bumps, then 6. */
    bell: function (c, W, H, t) {
      var a = Math.cos(2 * Math.PI * SLOW * t), b = Math.cos(2 * Math.PI * 2 * SLOW * t);
      var cx = W / 2, cy = H / 2, R = H * 0.36;
      c.strokeStyle = Shade('#d9c6aa', '#7a6a54');
      c.lineWidth = 1;
      c.setLineDash([3, 4]);
      c.beginPath();
      c.arc(cx, cy, R, 0, 2 * Math.PI);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      for (var i = 0; i <= 160; i++) {
        var th = i / 160 * 2 * Math.PI, rr = R * (1 + 0.12 * a * Math.cos(2 * th) + 0.06 * b * Math.cos(3 * th));
        var x = cx + rr * Math.cos(th), y = cy - rr * Math.sin(th);
        if (i === 0) { c.moveTo(x, y); } else { c.lineTo(x, y); }
      }
      c.closePath();
      c.fillStyle = 'rgba(196, 146, 72, 0.35)';
      c.fill();
      c.strokeStyle = Shade('#8a5a1e', '#c08c48');
      c.lineWidth = 7;
      c.stroke();
      c.fillStyle = Shade('#6b4226', '#a87850');
      c.beginPath();
      c.arc(cx, cy, R * 0.14, 0, 2 * Math.PI);
      c.fill();
    }
  };

  /* A round face shaded on a small grid and drawn scaled up. */
  function face(c, W, H, cache, base, light, dark, rim, disp) {
    var N = 64, R = H * 0.4, cx = W / 2, cy = H / 2;
    if (!cache.grid) {
      cache.grid = document.createElement('canvas');
      cache.grid.width = cache.grid.height = N;
      cache.img = cache.grid.getContext('2d').createImageData(N, N);
    }
    var d = cache.img.data;
    for (var y = 0, o = 0; y < N; y++) {
      for (var x = 0; x < N; x++, o += 4) {
        // every pixel is filled, out to the corners, so the clip to a circle
        // below leaves a smooth edge
        var u = (x + 0.5) / N * 2 - 1, v = 1 - (y + 0.5) / N * 2, r = Math.min(1, Math.sqrt(u * u + v * v));
        var s = Math.max(-1, Math.min(1, 1.6 * disp(r, Math.atan2(v, u)))), to = s > 0 ? light : dark, k = Math.abs(s);
        d[o] = base[0] + (to[0] - base[0]) * k;
        d[o + 1] = base[1] + (to[1] - base[1]) * k;
        d[o + 2] = base[2] + (to[2] - base[2]) * k;
        d[o + 3] = 255;
      }
    }
    cache.grid.getContext('2d').putImageData(cache.img, 0, 0);
    if (rim) {
      c.fillStyle = rim;
      c.beginPath();
      c.arc(cx, cy, R * 1.12, 0, 2 * Math.PI);
      c.fill();
    }
    c.save();
    c.beginPath();
    c.arc(cx, cy, R, 0, 2 * Math.PI);
    c.clip();
    c.imageSmoothingEnabled = true;
    c.drawImage(cache.grid, cx - R, cy - R, 2 * R, 2 * R);
    c.restore();
  }

  var pictures = [].map.call(document.querySelectorAll('.ho-card canvas[data-kind]'), function (cv) {
    return { cv: cv, kind: cv.dataset.kind, cache: {} };
  });

  function frame() {
    var t = still ? 0.15 / SLOW : performance.now() / 1000;
    var dpr = window.devicePixelRatio || 1, view = window.innerHeight;
    pictures.forEach(function (p) {
      var box = p.cv.getBoundingClientRect();
      if (box.bottom < 0 || box.top > view || box.width === 0) { return; }
      if (p.cv.width !== Math.round(box.width * dpr)) {
        p.cv.width = Math.round(box.width * dpr);
        p.cv.height = Math.round(box.height * dpr);
      }
      var c = p.cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, box.width, box.height);
      c.lineCap = 'round';
      DRAW[p.kind](c, box.width, box.height, t, p.cache);
    });
    if (!still) { requestAnimationFrame(frame); }
  }

  /* ---------- The chart of every instrument's partials ---------- */

  var ROWS = [
    ['String', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    ['Open pipe', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    ['Closed pipe', [1, 3, 5, 7, 9]],
    ['Marimba bar', [1, 4, 10]],
    ['Xylophone bar', [1, 3, 6]],
    ['Glockenspiel', [1, 2.76, 5.4, 8.93]],
    ['Bell', [1, 2, 2.4, 3, 4, 5, 5.33, 6, 8]],
    ['Drum', [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5, 3.6]],
    ['Gong', [1, 1.73, 2.33, 3.91, 4.11, 6.3, 6.71, 7.34, 8.94]]
  ];

  function chart() {
    var box = document.getElementById('ho-chart');
    if (!box) { return; }
    var left = 118, right = 590, top = 16, gap = 34, top10 = 10.4;
    var base = top + gap * ROWS.length;
    var xOf = function (q) { return left + (q - 0.6) / (top10 - 0.6) * (right - left); };
    var out = '';
    for (var n = 1; n <= 10; n++) {
      out += '<line x1="' + xOf(n) + '" y1="' + top + '" x2="' + xOf(n) + '" y2="' + (base - 8) +
        '" stroke="#b9a88f" stroke-width="1.5" stroke-dasharray="3 4"/>';
      out += '<text x="' + xOf(n) + '" y="' + (base + 10) + '" text-anchor="middle" font-size="14" fill="#6b4a2b">' + n + '</text>';
    }
    ROWS.forEach(function (row, i) {
      var y = top + gap * i + gap / 2 - 4;
      out += '<text x="' + (left - 12) + '" y="' + (y + 5) + '" text-anchor="end" font-size="15" font-weight="700" fill="#3b2314">' + row[0] + '</text>';
      out += '<line x1="' + xOf(0.8) + '" y1="' + y + '" x2="' + right + '" y2="' + y + '" stroke="#eadcc6" stroke-width="2"/>';
      row[1].forEach(function (q) {
        out += '<circle cx="' + xOf(q).toFixed(1) + '" cy="' + y + '" r="7.5" fill="' + noteColor(q) + '" stroke="#3b2314" stroke-width="1"><title>' +
          row[0] + ': ' + q + ' times the lowest, ' + NAMES[((Math.round(12 * Math.log(q) / Math.LN2) % 12) + 12) % 12] + ' if the lowest is C</title></circle>';
      });
    });
    out += '<text x="' + ((left + right) / 2) + '" y="' + (base + 32) + '" text-anchor="middle" font-size="14" fill="#6b4a2b">times the frequency of the lowest partial</text>';
    box.innerHTML = '<svg viewBox="0 0 600 ' + (base + 42) + '" role="img" aria-label="Each instrument\'s partials on one scale, against the whole numbers">' + out + '</svg>';
  }

  chart();
  requestAnimationFrame(frame);
})();
