// Draws images/triad-prism-tile.svg, the Triad Prism tile: the ring of three-note chords,
// its triangle twisted a third of a turn, coloured round in the bell colours.
// Run: node _scripts/triad-prism-tile.js images/triad-prism-tile.svg 0.75 0.6
const RING = 1, TUBE = 0.62, NU = 60;
function at(u, w) {
  const th = 2 * Math.PI * u, ph = Math.PI / 2 + 2 * Math.PI / 3 * u;
  let out = 0, up = 0;
  for (let k = 0; k < 3; k++) { const a = ph + 2 * Math.PI * k / 3; out += w[k] * Math.cos(a); up += w[k] * Math.sin(a); }
  const rr = RING + TUBE * out;
  return [rr * Math.cos(th), rr * Math.sin(th), TUBE * up];
}
const CORNER = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function turnX(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
function turnZ(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
function times(X, Y) { return X.map(r => [0, 1, 2].map(j => r[0] * Y[0][j] + r[1] * Y[1][j] + r[2] * Y[2][j])); }
const V = times(turnX(+process.argv[3]), turnZ(+process.argv[4]));
const S = 64 / (2 * (RING + TUBE) + 0.2), W = 64;
const proj = P => ({ x: W / 2 + S * (V[0][0] * P[0] + V[0][1] * P[1] + V[0][2] * P[2]),
                     d: V[1][0] * P[0] + V[1][1] * P[1] + V[1][2] * P[2],
                     y: W / 2 - S * (V[2][0] * P[0] + V[2][1] * P[1] + V[2][2] * P[2]) });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// the bell colours, round the ring
const COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f', '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
function shade(hex, f) {
  const v = parseInt(hex.slice(1), 16), c = [v >> 16, (v >> 8) & 255, v & 255];
  return '#' + c.map(x => Math.max(0, Math.min(255, Math.round(f >= 1 ? x + (255 - x) * (f - 1) : x * f))).toString(16).padStart(2, '0')).join('');
}
const faces = [];
for (let i = 0; i < NU; i++) {
  const u0 = i / NU, u1 = (i + 1) / NU;
  for (let k = 0; k < 3; k++) {
    const A = at(u0, CORNER[k]), B = at(u0, CORNER[(k + 1) % 3]), C = at(u1, CORNER[(k + 1) % 3]), D = at(u1, CORNER[k]);
    let n = cross(sub(B, A), sub(D, A));
    const mid = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (A[2] + C[2]) / 2], axis = at((u0 + u1) / 2, [1 / 3, 1 / 3, 1 / 3]);
    if (dot(n, sub(mid, axis)) < 0) { n = n.map(x => -x); }
    const len = Math.sqrt(dot(n, n)); n = n.map(x => x / len);
    const toward = -(V[1][0] * n[0] + V[1][1] * n[1] + V[1][2] * n[2]);
    if (toward <= 0) { continue; }
    const pts = [A, B, C, D].map(proj);
    const light = 0.62 + 0.5 * Math.max(0, V[2][0] * n[0] + V[2][1] * n[1] + V[2][2] * n[2]) + 0.15 * toward;
    const col = shade(COLORS[Math.floor(12 * (u0 + u1) / 2) % 12], [1.25, 1.02, 0.82][k] * (0.88 + 0.18 * toward));
    faces.push({ pts, d: (pts[0].d + pts[2].d) / 2, col });
  }
}
faces.sort((a, b) => b.d - a.d);
var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><title>Twisted triangular ring</title>';
for (const f of faces) {
  const p = f.pts.map(q => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(' ');
  svg += `<polygon points="${p}" fill="${f.col}" stroke="${f.col}" stroke-width="0.35"/>`;
}
// the one edge, three times round, where it can be seen
for (let k = 0; k < 3; k++) {
  for (let i = 0; i < NU; i++) {
    const a = proj(at(i / NU, CORNER[k])), b = proj(at((i + 1) / NU, CORNER[k]));
    const axisD = proj(at((i + 0.5) / NU, [1 / 3, 1 / 3, 1 / 3])).d;
    if ((a.d + b.d) / 2 > axisD) { continue; }
    svg += `<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" stroke="#3a2a4a" stroke-width="1.1" stroke-linecap="round"/>`;
  }
}
svg += '</svg>\n';
const nums = [...svg.matchAll(/points="([^"]+)"/g)].flatMap(m => m[1].split(' ').map(p => p.split(',').map(Number)));
const xs = nums.map(p => p[0]), ys = nums.map(p => p[1]);
const x0 = Math.min(...xs) - 1.5, y0 = Math.min(...ys) - 1.5, w = Math.max(...xs) - x0 + 1.5, h = Math.max(...ys) - y0 + 1.5;
svg = svg.replace('viewBox="0 0 64 64" width="64" height="64"', `viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" width="${(64 * w / h).toFixed(0)}" height="64"`);
require('fs').writeFileSync(process.argv[2], svg);
