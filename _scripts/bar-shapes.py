"""Work out how glockenspiel, xylophone, marimba and vibraphone bars bend.

Each bar is a beam free at both ends, flat on top, with an arch carved into
its underside. Its depth along the bar, s running from 0 at one end to 1
at the other, is

    depth(s) = 1 - cut * (1 - (|s - 0.5| / half) ** 3)   where |s - 0.5| < half,
    depth(s) = 1                                          elsewhere,

full depth near the ends, then an arch over the middle `2 * half` of the
bar, flattish at the top, leaving it 1 - cut deep at the middle. Stiffness goes as depth cubed and mass as depth, so
only the shape of the arch matters: not the bar's length, how thick it is,
or what it is made of. Finite elements (Hermite cubics) give its partials;
`half` and `cut` are searched for the partials each instrument is tuned to.

Writes tools/bar-shapes.js, which line-harmonics.js reads. Run it again only
if the bars change:  python3 _scripts/bar-shapes.py
"""
import json
import pathlib

import numpy as np

ELEMENTS = 200
SAMPLES = 201
PARTIALS = 4


def depth(s, half, cut):
    d = np.abs(s - 0.5)
    return np.where(d < half, 1 - cut * (1 - (d / max(half, 1e-9)) ** 3), 1.0)


def modes(half, cut, n=ELEMENTS):
    """The bar's partials: frequency ratios and shapes, sampled along it."""
    le = 1.0 / n
    dof = 2 * (n + 1)
    K = np.zeros((dof, dof))
    M = np.zeros((dof, dof))
    k0 = np.array([[12, 6 * le, -12, 6 * le],
                   [6 * le, 4 * le * le, -6 * le, 2 * le * le],
                   [-12, -6 * le, 12, -6 * le],
                   [6 * le, 2 * le * le, -6 * le, 4 * le * le]]) / le ** 3
    m0 = np.array([[156, 22 * le, 54, -13 * le],
                   [22 * le, 4 * le * le, 13 * le, -3 * le * le],
                   [54, 13 * le, 156, -22 * le],
                   [-13 * le, -3 * le * le, -22 * le, 4 * le * le]]) * le / 420
    for e in range(n):
        h = depth((e + 0.5) * le, half, cut)
        idx = slice(2 * e, 2 * e + 4)
        K[idx, idx] += h ** 3 * k0
        M[idx, idx] += h * m0
    L = np.linalg.cholesky(M)
    Li = np.linalg.inv(L)
    w2, v = np.linalg.eigh(Li @ K @ Li.T)
    v = Li.T @ v
    # the first two are the bar moving and turning without bending
    w2, v = w2[2:2 + PARTIALS], v[:, 2:2 + PARTIALS]
    freq = np.sqrt(w2)
    xs = np.linspace(0, 1, n + 1)
    ss = np.linspace(0, 1, SAMPLES)
    shapes = []
    for k in range(PARTIALS):
        y = np.interp(ss, xs, v[0::2, k])
        y /= np.max(np.abs(y))
        if y[0] < 0:  # every shape starts upward at the left end
            y = -y
        shapes.append(y)
    return freq / freq[0], shapes


def fit(target):
    """The half and cut whose second and third partials land nearest the target."""
    def err(half, cut):
        r, _ = modes(half, cut, 60)
        return np.log(r[1] / target[0]) ** 2 + np.log(r[2] / target[1]) ** 2
    best = min((err(h, c), h, c) for h in np.linspace(0.15, 0.5, 36) for c in np.linspace(0, 0.9, 91))
    step = 0.01
    for _ in range(4):  # look closer around the best point
        _, h0, c0 = best
        best = min([best] + [(err(h, c), h, c) for h in np.linspace(h0 - step, h0 + step, 9)
                             for c in np.linspace(c0 - step, c0 + step, 9)])
        step /= 4
    return best[1], best[2]


def zeros(y):
    ss = np.linspace(0, 1, len(y))
    out = []
    for i in range(1, len(y)):
        if y[i - 1] * y[i] < 0:
            out.append(ss[i - 1] + (ss[i] - ss[i - 1]) * y[i - 1] / (y[i - 1] - y[i]))
    return out


# Glockenspiel bars are plain; marimba and vibraphone bars are tuned to
# 1, 4 and 10; xylophone bars to 1, 3 and 6.
BARS = {'glockenspiel': None, 'xylophone': (3, 6), 'marimba': (4, 10)}

out = {}
for name, target in BARS.items():
    half, cut = (0.3, 0.0) if target is None else fit(target)
    r, shapes = modes(half, cut)
    print(f'{name}: half {half:.3f} cut {cut:.3f} ratios {np.round(r, 2)}')
    for k, y in enumerate(shapes):
        print(f'   partial {k + 1} still at', [round(float(z), 3) for z in zeros(y)])
    out[name] = {
        'half': round(float(half), 3),
        'cut': round(float(cut), 3),
        'ratios': [round(float(x), 2) for x in r],
        'shapes': [[round(float(v), 4) for v in y] for y in shapes],
    }

js = ('/* Made by _scripts/bar-shapes.py: each bar\'s arch (its depth is\n'
      '   1 - cut * (1 - (|s - 0.5| / half)^3) within `half` of the middle, and 1\n'
      '   nearer the ends), its partials as times the lowest, and each partial\'s\n'
      '   shape sampled at ' + str(SAMPLES) + ' points from one end to the other. */\n'
      'var BAR_SHAPES = ' + json.dumps(out, separators=(',', ':')) + ';\n'
      "if (typeof module !== 'undefined' && module.exports) { module.exports = BAR_SHAPES; }\n")
path = pathlib.Path(__file__).resolve().parent.parent / 'tools' / 'bar-shapes.js'
path.write_text(js)
print('wrote', path, len(js), 'bytes')
