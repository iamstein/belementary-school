// Draws images/chaos-tile.svg, the Chaos Variations tile: the Lorenz
// butterfly, seen from the front (x across, z up), its path coloured in
// turn through the bell colours.
// Run: node _scripts/chaos-tile.js images/chaos-tile.svg
const fs = require('fs');
const COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f', '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f'];
const h = 0.01, s = 10, r = 28, b = 8 / 3, STEPS = 1100;
let x = -7, y = -13, z = 10;
const pts = [];
const f = (x, y, z) => [s * (y - x), r * x - y - x * z, x * y - b * z];
for (let k = 0; k <= STEPS; k++) {
  pts.push([x, z]);
  const a = f(x, y, z), c = f(x + h / 2 * a[0], y + h / 2 * a[1], z + h / 2 * a[2]),
        d = f(x + h / 2 * c[0], y + h / 2 * c[1], z + h / 2 * c[2]), e = f(x + h * d[0], y + h * d[1], z + h * d[2]);
  x += h / 6 * (a[0] + 2 * c[0] + 2 * d[0] + e[0]); y += h / 6 * (a[1] + 2 * c[1] + 2 * d[1] + e[1]); z += h / 6 * (a[2] + 2 * c[2] + 2 * d[2] + e[2]);
}
const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
const W = 80, S = W / (x1 - x0), H = (z1 - z0) * S, pad = 2;
const P = p => [(pad + (p[0] - x0) * S).toFixed(2), (pad + (z1 - p[1]) * S).toFixed(2)];
// one stretch of path per colour, round and round the colours
const per = Math.ceil(pts.length / 24);
let out = '';
for (let i = 0; i < pts.length - 1; i += per) {
  const seg = pts.slice(i, Math.min(pts.length, i + per + 1)).map(P).map(q => q.join(',')).join(' ');
  out += `<polyline points="${seg}" fill="none" stroke="${COLORS[(i / per) % 12]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const vw = W + 2 * pad, vh = H + 2 * pad;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(1)} ${vh.toFixed(1)}" width="${Math.round(64 * vw / vh)}" height="64"><title>The Lorenz butterfly</title>${out}</svg>\n`;
fs.writeFileSync(process.argv[2], svg);
console.log('wrote', process.argv[2], vw.toFixed(1), vh.toFixed(1));
