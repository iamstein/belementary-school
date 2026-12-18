"""Draws the pictures shown when a link to the site is shared on Facebook,
LinkedIn, a text message and so on: the singing bells from the Bells game
in a classroom, grandmas, grandpas, grown-ups and babies, learning their
notes from a grandma bell at the chalkboard.

The home page's picture, images/share.png, has the site's name and a scale
on the board. Every page with a tile on the home page gets its own,
images/share/<folder>-<page>.png: the same classroom, with the page's name
on the board, the tile's picture drawn large, the tile's line beside it,
and the teacher's pointer on the picture. _scripts/share-pages.py, run
after the site is rendered, points each page's link preview at its own.

Draws each as SVG, then has Chrome turn it into a PNG at 1200 by 630, the
size those sites ask for. The fonts are macOS ones (Chalkduster for the
chalk, Apple Color Emoji for the tiles' pictures), so run it on a Mac
after adding or changing a tile:

    python3 _scripts/make-share-image.py
"""
import base64
import html
import importlib.util
import math
import os
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'images')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

W, H = 1200, 630
INK = '#3b2314'
GREY, GREY_LINE = '#ececf1', '#9d9da8'
COLORS = ['#e0352b', '#e8622a', '#f08c25', '#f5b51f', '#f2d91c', '#8cc63f',
          '#3fae5a', '#1fa39a', '#2b7fc4', '#6c4fb5', '#a24bb0', '#e0679f']
WHITE_KEYS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
BELL = ('M50 24 C30 24 27 46 24 64 C22 76 12 80 12 92 C12 102 30 106 50 106 '
        'C70 106 88 102 88 92 C88 80 78 76 76 64 C73 46 70 24 50 24 Z')


def darker(hex_color, f=0.72):
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    return '#%02x%02x%02x' % (int(r * f), int(g * f), int(b * f))


# Faces, drawn as in games/bells.js, on the bell's own 100 by 110 grid.
def eyes(r=3.5):
    return (f'<circle cx="40" cy="58" r="{r}" fill="{INK}"/>'
            f'<circle cx="60" cy="58" r="{r}" fill="{INK}"/>')


SMILE = f'<path d="M41 70 Q50 79 59 70" stroke="{INK}" stroke-width="3" fill="none" stroke-linecap="round"/>'
SING = f'<ellipse cx="50" cy="74" rx="6" ry="7.5" fill="{INK}"/><ellipse cx="50" cy="77.5" rx="3.6" ry="2.6" fill="#ff7f97"/>'
CHEEKS = ('<circle cx="31" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>'
          '<circle cx="69" cy="68" r="5" fill="#ff7f97" opacity="0.45"/>')
GLASSES = (f'<circle cx="40" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="{INK}" stroke-width="2.2"/>'
           f'<circle cx="60" cy="58" r="8" fill="rgba(255,255,255,0.3)" stroke="{INK}" stroke-width="2.2"/>'
           f'<path d="M48 57 Q50 55 52 57" stroke="{INK}" stroke-width="2.2" fill="none"/>')


def grandma(glasses=True, mouth=SMILE):
    curls = ''.join(
        f'<circle cx="{x}" cy="{y}" r="8.5" fill="{GREY}" stroke="{GREY_LINE}" stroke-width="1.5"/>'
        for x, y in [(30, 47), (34, 36), (42, 29), (58, 29), (66, 36), (70, 47)])
    return curls + CHEEKS + eyes() + (GLASSES if glasses else '') + mouth


def grandpa(glasses=False):
    return (f'<ellipse cx="26" cy="49" rx="6.5" ry="10" fill="{GREY}" stroke="{GREY_LINE}" stroke-width="1.5"/>'
            f'<ellipse cx="74" cy="49" rx="6.5" ry="10" fill="{GREY}" stroke="{GREY_LINE}" stroke-width="1.5"/>'
            '<path d="M42 35 Q48 32 54 34" stroke="rgba(255,255,255,0.5)" stroke-width="3" fill="none" stroke-linecap="round"/>'
            + eyes() + (GLASSES if glasses else '') +
            f'<path d="M33 49 L46 50" stroke="{GREY}" stroke-width="4.5" stroke-linecap="round"/>'
            f'<path d="M54 50 L67 49" stroke="{GREY}" stroke-width="4.5" stroke-linecap="round"/>'
            f'<path d="M50 76 Q45 80 41 76" stroke="{INK}" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
            f'<path d="M36 71 Q43 63 50 68 Q57 63 64 71 Q57 75 50 72 Q43 75 36 71 Z" fill="{GREY}" stroke="{GREY_LINE}" stroke-width="1.5"/>')


def baby(dummy=False):
    big = (f'<circle cx="40" cy="59" r="5" fill="{INK}"/><circle cx="60" cy="59" r="5" fill="{INK}"/>'
           '<circle cx="38.3" cy="57.2" r="1.8" fill="#fff"/><circle cx="58.3" cy="57.2" r="1.8" fill="#fff"/>')
    curl = f'<path d="M50 31 C43 31 43 40 50 40 C55 40 55 34 51 34" stroke="{INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    mouth = ('<circle cx="50" cy="74" r="6.5" fill="#fff" stroke="#5bb5e0" stroke-width="2.5"/>'
             '<circle cx="50" cy="74" r="2.2" fill="#5bb5e0"/>') if dummy else \
        f'<path d="M45 71 Q50 76.5 55 71" stroke="{INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    return curl + CHEEKS + big + mouth


def grown_up(mouth=SMILE, glasses=False):
    hair = f'<path d="M34 34 Q50 18 66 34 Q58 29 50 31 Q42 29 34 34 Z" fill="{INK}"/>'
    return hair + eyes() + (GLASSES if glasses else '') + mouth


def arm(color, pts, hand=True):
    """An arm from the bell's side, through the points given, on the bell's grid."""
    d = 'M' + ' '.join(f'{x} {y}' for x, y in pts)
    out = f'<path d="{d}" stroke="{darker(color)}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    if hand:
        x, y = pts[-1]
        out += f'<circle cx="{x}" cy="{y}" r="6" fill="{darker(color)}"/>'
    return out


def bell(x, y, scale, color, face, label=None, behind='', front=''):
    """A bell with its top left corner at x, y on the picture. `behind` is drawn
    before the body (arms going back), `front` after it (arms, things held)."""
    tag = ''
    if label:
        tag = (f'<circle cx="50" cy="10" r="17" fill="#fff" stroke="{color}" stroke-width="3"/>'
               f'<text x="50" y="10" dy="0.36em" text-anchor="middle" font-size="24" font-weight="800" '
               f'font-family="Arial Rounded MT Bold, Arial, sans-serif" fill="{INK}">{label}</text>')
    else:
        tag = f'<circle cx="50" cy="16" r="9" fill="none" stroke="{darker(color)}" stroke-width="5"/>'
    return (f'<g transform="translate({x} {y}) scale({scale})">' + behind +
            f'<path d="{BELL}" fill="{color}"/>'
            '<path d="M22 94 Q26 100 34 101" stroke="rgba(255,255,255,0.55)" stroke-width="3" fill="none" stroke-linecap="round"/>'
            + face + tag + front + '</g>')


def desk(x, w=124):
    top = 492
    return (f'<rect x="{x + 10}" y="{top + 10}" width="9" height="{H - top}" fill="#8a5a2f"/>'
            f'<rect x="{x + w - 19}" y="{top + 10}" width="9" height="{H - top}" fill="#8a5a2f"/>'
            f'<rect x="{x + 4}" y="{top + 12}" width="{w - 8}" height="62" rx="4" fill="#c98a4e"/>'
            f'<rect x="{x}" y="{top}" width="{w}" height="16" rx="5" fill="#b5773f"/>'
            f'<rect x="{x + 4}" y="{top + 2}" width="{w - 8}" height="4" rx="2" fill="#d9a26a"/>')


def note_char(x, y, ch, color, size=34, rot=0):
    return (f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-family="Apple Symbols, Arial Unicode MS, sans-serif" '
            f'transform="rotate({rot} {x} {y})">{ch}</text>')


CHALK = 'font-family="Chalkduster, Chalkboard SE, Comic Sans MS, sans-serif" fill="#f4f1e8"'


def home_board(p, bx, by, bw, bh):
    """The home page's board: the site's name, and C to C on a staff, each
    note in its bell's colour. Returns where the pointer's tip goes: just
    left of the low C."""
    chalk = CHALK
    p.append(f'<text x="{bx + bw / 2}" y="{by + 74}" text-anchor="middle" font-size="62" {chalk}>Belementary School</text>')

    # A staff with C to C, each note in its bell's colour, its name beneath.
    sx0, sx1, top, gap = bx + 34, bx + bw - 30, 152, 15
    for i in range(5):
        p.append(f'<line x1="{sx0}" x2="{sx1}" y1="{top + i * gap}" y2="{top + i * gap}" stroke="#f4f1e8" stroke-width="2.4" opacity="0.85"/>')
    p.append(f'<text x="{sx0 + 4}" y="{top + 4 * gap + 20}" font-size="98" fill="#f4f1e8" '
             'font-family="Apple Symbols, Bravura, Noto Music, sans-serif">&#x1D11E;</text>')
    bottom = top + 4 * gap  # E4
    names = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C']
    for i, n in enumerate(names):
        step = i - 2  # half-gaps above E4
        ny = bottom - step * gap / 2
        nx = sx0 + 130 + i * 70
        col = COLORS[WHITE_KEYS[n]]
        if i == 0:
            p.append(f'<line x1="{nx - 20}" x2="{nx + 20}" y1="{ny}" y2="{ny}" stroke="#f4f1e8" stroke-width="2.4"/>')
        p.append(f'<ellipse cx="{nx}" cy="{ny}" rx="11.5" ry="8.5" transform="rotate(-20 {nx} {ny})" fill="{col}" stroke="#f4f1e8" stroke-width="1.5"/>')
        p.append(f'<line x1="{nx + 10.5}" x2="{nx + 10.5}" y1="{ny - 2}" y2="{ny - 44}" stroke="#f4f1e8" stroke-width="2.4"/>')
        p.append(f'<text x="{nx}" y="{by + bh - 22}" text-anchor="middle" font-size="34" font-family="Chalkduster, sans-serif" fill="{col}">{n}</text>')
    return sx0 + 130 - 14, bottom + gap + 6


HAND_AT = (278, 344)   # the teacher's hand, where the pointer starts


def page_board(p, bx, by, bw, bh, page):
    """A page's board: its name across the top in chalk, its tile's picture
    large in a ring of chalk in the tile's colour, and the tile's line
    beside it. Returns where the pointer's tip goes: on the ring, on the
    side towards the teacher."""
    p.append(f'<text class="fit" data-width="{bw - 60}" x="{bx + bw / 2}" y="{by + 72}" '
             f'text-anchor="middle" font-size="58" {CHALK}>{html.escape(page["title"])}</text>')
    cx, cy, r = bx + 215, by + 196, 92
    p.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="rgba(255,255,255,0.06)" stroke="{page["color"]}" '
             'stroke-width="6" opacity="0.95"/>')
    if page['pic'].endswith('.svg'):
        with open(os.path.join(ROOT, page['pic']), 'rb') as f:
            data = base64.b64encode(f.read()).decode()
        side = 118   # a square that fits inside the ring, corners and all
        p.append(f'<image href="data:image/svg+xml;base64,{data}" x="{cx - side / 2}" y="{cy - side / 2}" '
                 f'width="{side}" height="{side}" preserveAspectRatio="xMidYMid meet"/>')
    else:
        p.append(f'<foreignObject x="{cx - r}" y="{cy - r}" width="{2 * r}" height="{2 * r}">'
                 '<div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;'
                 'align-items:center;justify-content:center;font-size:112px;line-height:1;'
                 f'font-family:\'Apple Color Emoji\'">{page["pic"]}</div></foreignObject>')
    nx = cx + r + 34
    p.append(f'<foreignObject x="{nx}" y="{by + 104}" width="{bx + bw - 26 - nx}" height="{bh - 118}">'
             '<div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;'
             'align-items:center;font-family:Chalkduster,\'Chalkboard SE\',sans-serif;font-size:34px;'
             f'line-height:1.35;color:#f4f1e8">{html.escape(page["note"])}</div></foreignObject>')
    dx, dy = cx - HAND_AT[0], cy - HAND_AT[1]
    d = math.hypot(dx, dy)
    return cx - dx / d * (r + 6), cy - dy / d * (r + 6)


def scene(page=None):
    """The classroom. page is None for the home page's picture, or a tile:
    { title, note, pic, color } for a page's own."""
    p = []
    # Wall, a stripe of wainscot, and the floor.
    p.append(f'<rect width="{W}" height="{H}" fill="#fff4dc"/>')
    p.append(f'<rect y="430" width="{W}" height="{H - 430}" fill="#f7dfb0"/>')
    p.append(f'<rect y="426" width="{W}" height="8" fill="#e8c48a"/>')
    p.append(f'<rect y="575" width="{W}" height="{H - 575}" fill="#d29a62"/>')

    # The chalkboard.
    bx, by, bw, bh = 262, 26, 760, 300
    p.append(f'<rect x="{bx - 14}" y="{by - 14}" width="{bw + 28}" height="{bh + 28}" rx="10" fill="#a0673a"/>')
    p.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="4" fill="#2f5a45"/>')
    p.append(f'<rect x="{bx - 24}" y="{by + bh + 10}" width="{bw + 48}" height="12" rx="4" fill="#8a5a2f"/>')
    p.append(f'<rect x="{bx + 60}" y="{by + bh + 4}" width="34" height="8" rx="3" fill="#fff"/>')
    p.append(f'<rect x="{bx + 110}" y="{by + bh + 4}" width="26" height="8" rx="3" fill="#f5b51f"/>')
    p.append(f'<rect x="{bx + bw - 120}" y="{by + bh + 1}" width="56" height="12" rx="3" fill="#6b6b78"/>')
    if page is None:
        tip_xy = home_board(p, bx, by, bw, bh)
    else:
        tip_xy = page_board(p, bx, by, bw, bh, page)

    # A clock on the wall at eleven o'clock in the morning.
    cx, cy = 1112, 92
    p.append(f'<circle cx="{cx}" cy="{cy}" r="46" fill="#fff" stroke="#e0352b" stroke-width="7"/>')
    for k in range(12):
        a = k * math.pi / 6
        p.append(f'<circle cx="{cx + 36 * math.sin(a):.1f}" cy="{cy - 36 * math.cos(a):.1f}" r="2.6" fill="{INK}"/>')
    p.append(f'<path d="M{cx} {cy} L{cx} {cy - 28}" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
             f'<path d="M{cx} {cy} L{cx - 10.8:.1f} {cy - 18.7:.1f}" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>'
             f'<circle cx="{cx}" cy="{cy}" r="4" fill="{INK}"/>')

    # The teacher: a grandma bell with glasses, singing, her pointer on the
    # board.
    t_col, ts, tx, ty = COLORS[8], 2.4, 0, 330
    hand = darker(t_col)
    tip = ((tip_xy[0] - tx) / ts, (tip_xy[1] - ty) / ts)
    pointer = (f'<path d="M84 66 Q102 46 116 6" stroke="{hand}" stroke-width="6" fill="none" stroke-linecap="round"/>'
               f'<line x1="112" y1="12" x2="{tip[0]:.1f}" y2="{tip[1]:.1f}" stroke="#7a4a22" stroke-width="3" stroke-linecap="round"/>'
               f'<circle cx="{tip[0]:.1f}" cy="{tip[1]:.1f}" r="2.6" fill="#e0352b"/>'
               f'<circle cx="116" cy="6" r="6" fill="{hand}"/>')
    p.append(bell(tx, ty, ts, t_col, grandma(glasses=True, mouth=SING),
                  front=pointer))
    p.append(note_char(18, 372, '&#x266A;', COLORS[0], 46, -12))
    p.append(note_char(196, 388, '&#x266B;', COLORS[5], 40, 10))

    # The class, a bell for each note, C to B, each behind a desk.
    x0, step, dw = 300, 128, 118
    students = [
        # note, scale, lift, face, raised hand
        ('C', 1.26, 0, grandpa(glasses=True), False),
        ('D', 0.86, 18, baby(dummy=True), False),
        ('E', 1.2, 0, grandma(glasses=False, mouth=SING), False),
        ('F', 1.1, 0, grown_up(mouth=SING), True),
        ('G', 0.88, 18, baby(), False),
        ('A', 1.12, 0, grown_up(glasses=True), False),
        ('B', 1.24, 0, grandpa(), False),
    ]
    for i, (n, s, lift, fc, hand_up) in enumerate(students):
        col = COLORS[WHITE_KEYS[n]]
        dx = x0 + i * step
        front = arm(col, [(84, 74), (100, 52), (104, 14)]) if hand_up else ''
        p.append(bell(dx + dw / 2 - 50 * s, 505 - 106 * s - lift, s, col, fc, label=n, front=front))
    for i in range(len(students)):
        p.append(desk(x0 + i * step, dw))

    def corner(i):  # the desk's right-hand corner, clear of the face
        return x0 + i * step + dw

    # C, a grandpa, has his music on a little stand.
    d = x0
    p.append(f'<g transform="translate({d + 2} 462) rotate(-8)"><rect width="40" height="28" rx="2" fill="#fff" stroke="{GREY_LINE}"/>'
             + ''.join(f'<line x1="4" x2="36" y1="{6 + k * 4}" y2="{6 + k * 4}" stroke="{GREY_LINE}" stroke-width="1"/>' for k in range(5))
             + f'<circle cx="12" cy="12" r="2.6" fill="{INK}"/><circle cx="22" cy="16" r="2.6" fill="{INK}"/><circle cx="31" cy="10" r="2.6" fill="{INK}"/></g>')
    # D, a baby, has building blocks.
    c = corner(1)
    for bxk, byk, colk, ch in [(-52, 468, COLORS[0], 'C'), (-26, 468, COLORS[8], 'D'), (-39, 444, COLORS[4], 'E')]:
        p.append(f'<rect x="{c + bxk}" y="{byk}" width="24" height="24" rx="3" fill="{colk}" stroke="{darker(colk)}" stroke-width="2"/>'
                 f'<text x="{c + bxk + 12}" y="{byk + 18}" text-anchor="middle" font-size="16" font-weight="800" font-family="Arial Rounded MT Bold, sans-serif" fill="#fff">{ch}</text>')
    # E, a grandma, has a cup of tea.
    c = corner(2)
    p.append(f'<path d="M{c - 30} 474 h22 v10 q0 8 -11 8 q-11 0 -11 -8 Z" fill="#fff" stroke="{GREY_LINE}" stroke-width="2"/>'
             f'<path d="M{c - 8} 477 q8 0 6 6 q-2 4 -6 3" stroke="{GREY_LINE}" stroke-width="2" fill="none"/>'
             f'<path d="M{c - 24} 468 q-4 -6 0 -12 M{c - 16} 468 q-4 -6 0 -12" stroke="#b9b9c6" stroke-width="2" fill="none"/>')
    # G, a baby, has a rattle.
    c = corner(4)
    p.append(f'<line x1="{c - 30}" y1="490" x2="{c - 14}" y2="470" stroke="{COLORS[11]}" stroke-width="5" stroke-linecap="round"/>'
             f'<circle cx="{c - 12}" cy="464" r="10" fill="{COLORS[4]}" stroke="{darker(COLORS[4])}" stroke-width="2"/>'
             f'<circle cx="{c - 15}" cy="461" r="3" fill="#fff" opacity="0.7"/>')
    # A, a grown-up, has a ukulele.
    c = corner(5)
    uk = '#c98a4e'
    p.append(f'<g transform="translate({c - 24} 482) rotate(-62)">'
             f'<rect x="8" y="-3" width="46" height="6" rx="2" fill="{darker(uk)}"/>'
             f'<rect x="52" y="-6" width="13" height="12" rx="3" fill="{darker(uk)}"/>'
             f'<circle cx="-8" cy="0" r="13" fill="{uk}"/><circle cx="10" cy="0" r="10" fill="{uk}"/>'
             f'<circle cx="3" cy="0" r="4" fill="{INK}"/></g>')
    # B, a grandpa, has an apple for the teacher.
    c = corner(6)
    p.append(f'<circle cx="{c - 18}" cy="480" r="12" fill="#e0352b"/><circle cx="{c - 22}" cy="476" r="3" fill="#fff" opacity="0.6"/>'
             f'<path d="M{c - 18} 469 q1 -6 4 -8" stroke="#6b3e1d" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
             f'<path d="M{c - 15} 465 q8 -6 12 0 q-8 4 -12 0 Z" fill="#3fae5a"/>')

    # Sung notes from E and F, and "Me!" from F with a hand up.
    ex = x0 + 2 * step
    p.append(note_char(ex + 2, 400, '&#x266A;', COLORS[4], 32, -10))
    p.append(note_char(ex + 92, 392, '&#x266B;', COLORS[9], 30, 8))
    fx = x0 + 3 * step
    p.append(f'<g transform="translate({fx + 98} 346)"><path d="M10 0 h52 a10 10 0 0 1 10 10 v20 a10 10 0 0 1 -10 10 h-36 l-18 12 l4 -12 h-2 a10 10 0 0 1 -10 -10 v-20 a10 10 0 0 1 10 -10 Z" '
             f'fill="#fff" stroke="{INK}" stroke-width="2.2"/>'
             f'<text x="36" y="28" text-anchor="middle" font-size="23" font-family="Chalkboard SE, Comic Sans MS, sans-serif" font-weight="700" fill="{INK}">Me!</text></g>')
    p.append(note_char(1166, 392, '&#x266A;', COLORS[2], 32, 12))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">' + ''.join(p) + '</svg>'


COLOR_OF = {'red': '#e0352b', 'orange': '#e8741c', 'yellow': '#e5b400', 'green': '#3fae5a',
            'teal': '#1fa39a', 'blue': '#2b7fc4', 'purple': '#5a4fcf', 'violet': '#a24bb0',
            'pink': '#d6407f'}   # the tile colours in styles.css


def share_pages():
    """_scripts/share-pages.py, which reads the tiles and names the pictures."""
    spec = importlib.util.spec_from_file_location('share_pages', os.path.join(HERE, 'share-pages.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def shoot(svg, png_path, tmp):
    """Has Chrome draw the SVG, inline in a page so the chalk and pictures
    can be laid out there, and save it as a PNG. A name too long for the
    board is made smaller until it fits."""
    page = os.path.join(tmp, 'share.html')
    with open(page, 'w') as f:
        f.write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;overflow:hidden">'
                + svg +
                '<script>document.querySelectorAll("text.fit").forEach(function (t) {'
                '  var max = Number(t.dataset.width), size = Number(t.getAttribute("font-size"));'
                '  while (t.getComputedTextLength() > max && size > 20) { t.setAttribute("font-size", --size); }'
                '});</script></body></html>')
    subprocess.run([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars',
                    f'--window-size={W},{H}', f'--screenshot={png_path}', 'file://' + page],
                   check=True, capture_output=True)


def main():
    os.makedirs(os.path.join(OUT, 'share'), exist_ok=True)
    png_path = os.path.abspath(os.path.join(OUT, 'share.png'))
    with tempfile.TemporaryDirectory() as tmp:
        with open(os.path.join(tmp, 'share.svg'), 'w') as f:
            f.write(scene())
        page = os.path.join(tmp, 'home.html')
        with open(page, 'w') as f:
            f.write('<!DOCTYPE html><html><body style="margin:0;overflow:hidden">'
                    f'<img src="share.svg" width="{W}" height="{H}" style="display:block"></body></html>')
        subprocess.run([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars',
                        f'--window-size={W},{H}', f'--screenshot={png_path}', 'file://' + page],
                       check=True, capture_output=True)
        print('wrote', png_path)
        sp = share_pages()
        for t in sp.tiles():
            out = os.path.abspath(os.path.join(OUT, sp.share_name(t['href'])))
            shoot(scene(dict(t, color=COLOR_OF[t['colour']])), out, tmp)
            print('wrote', out)


if __name__ == '__main__':
    main()
