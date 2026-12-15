// Draws images/mobius-tile.svg, the Möbius Chords tile: a Möbius strip coloured round in
// the bell colours, lighter on the side facing you, with its one edge.
// Run: node _scripts/mobius-tile.js images/mobius-tile.svg 0.42 2.2 0.42
const BAND = +process.argv[5], NU = 90, NV = 4;
function at(u, v) { // u 0..1 round, v -1..1 across
  const t = 2 * Math.PI * u, w = BAND * v;
  const rr = 1 + w * Math.cos(t / 2);
  return [rr * Math.cos(t), rr * Math.sin(t), w * Math.sin(t / 2)];
}
function turnX(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
function turnZ(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
function times(X, Y) { return X.map(r => [0, 1, 2].map(j => r[0] * Y[0][j] + r[1] * Y[1][j] + r[2] * Y[2][j])); }
const V = times(turnX(+process.argv[3]), turnZ(+process.argv[4]));
const S = 64 / (2 * (1 + BAND) + 0.15), W = 64;
const proj = P => ({ x: W / 2 + S * (V[0][0] * P[0] + V[0][1] * P[1] + V[0][2] * P[2]),
                     d: V[1][0] * P[0] + V[1][1] * P[1] + V[1][2] * P[2],
                     y: W / 2 + 3 - S * (V[2][0] * P[0] + V[2][1] * P[1] + V[2][2] * P[2]) });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f', '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
function shade(hex, f) {
  const v = parseInt(hex.slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255];
  return '#' + c.map(x => Math.max(0, Math.min(255, Math.round(f >= 1 ? x + (255 - x) * (f - 1) : x * f))).toString(16).padStart(2, '0')).join('');
}
const faces = [];
for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
  const u0 = i / NU, u1 = (i + 1) / NU, v0 = -1 + 2 * j / NV, v1 = -1 + 2 * (j + 1) / NV;
  const A = at(u0, v0), B = at(u1, v0), C = at(u1, v1), D = at(u0, v1);
  let n = cross(sub(B, A), sub(D, A)); const len = Math.hypot(...n); n = n.map(x => x / len);
  const tw = V[1][0] * n[0] + V[1][1] * n[1] + V[1][2] * n[2], toward = Math.abs(tw);
  const pts = [A, B, C, D].map(proj);
  const light = (tw < 0 ? 1.15 : 0.78) * (0.85 + 0.2 * toward);
  faces.push({ pts, d: (pts[0].d + pts[2].d) / 2, col: shade(COLORS[Math.floor(12 * (u0 + u1) / 2) % 12], light) });
}
faces.sort((a, b) => b.d - a.d);
var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><title>Möbius strip</title>';
// edges drawn with the faces, in depth order, so the near band covers the far edge
const items = faces.map(f => ({ d: f.d, s: `<polygon points="${f.pts.map(q => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(' ')}" fill="${f.col}" stroke="${f.col}" stroke-width="0.35"/>` }));
for (let i = 0; i < 2 * NU; i++) {
  // the one edge goes round twice: v = 1 for the first time round, v = -1 (which it becomes) for the second
  const a = proj(at(i / NU, 1)), b = proj(at((i + 1) / NU, 1));
  items.push({ d: (a.d + b.d) / 2 - 0.001, s: `<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" stroke="#3a2a4a" stroke-width="1.1" stroke-linecap="round"/>` });
}
items.sort((a, b) => b.d - a.d);
svg += items.map(x => x.s).join('') + '</svg>\n';
const nums = [...svg.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(' ').map(p => p.split(',').map(Number)));
const xs = nums.map(p => p[0]), ys = nums.map(p => p[1]);
const x0 = Math.min(...xs) - 1.5, y0 = Math.min(...ys) - 1.5, w = Math.max(...xs) - x0 + 1.5, h = Math.max(...ys) - y0 + 1.5;
svg = svg.replace('viewBox="0 0 64 64" width="64" height="64"', `viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${(64 * w / h).toFixed(0)}" height="64"`);
require('fs').writeFileSync(process.argv[2], svg);
