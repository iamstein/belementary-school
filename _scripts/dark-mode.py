"""Writes the dark mode of the built pages.

The games' colours are written once, for light mode, in each page's own
<style> block and in the stylesheets. This script reads them in the built
site and puts a dark twin after every rule with a colour that has to
change:

    .tu-board { background: #fff; }
    :where(body.quarto-dark) .tu-board { background: #272b33; }

- light backgrounds and light fills become dark ones, a lighter one staying
  the lighter, so a white button still stands out on its tinted board;
- dark writing becomes light, keeping its hue;
- pale lines become dim ones, and dark lines light ones;
- strong colours (the bells' colours, a pressed button) stay as they are,
  and so does writing on them.

:where() adds nothing to a rule's weight, so a twin beats its own rule and
nothing else. A new game gets its dark mode from this with nothing to do,
apart from what its script draws: see Shade in theme-switch.html, and the
colours of drawn SVG at the end of styles.css.

A page whose colours should stay in dark mode, such as the piano's keys
or Pitch Slider's track, lists them in KEEP. A rule already written for body.quarto-dark is left
alone.

Quarto runs it after each render (post-render in _quarto.yml). To see the
dark twin of a colour: python3 _scripts/dark-mode.py '#3b2314'
"""
import math
import os
import re
import sys

KEEP = re.compile(r'\.pn-(white|black|name)\b|slider-runnable-track|moz-range-track')
MARK = '/* dark mode added */'
DARK = ':where(body.quarto-dark) '

COLOR = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b')


# ---------- Colours, as OKLab lightness, chroma and hue ----------

def parse(text):
    """(r, g, b, alpha), 0 to 1, or None."""
    if text == 'white':
        return 1, 1, 1, 1
    if text == 'black':
        return 0, 0, 0, 1
    if text.startswith('#'):
        h = text[1:]
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        if len(h) not in (6, 8):
            return None
        v = [int(h[i:i + 2], 16) / 255 for i in range(0, len(h), 2)]
        return tuple(v) if len(v) == 4 else (*v, 1)
    parts = re.findall(r'[\d.]+', text)
    if len(parts) < 3:
        return None
    return (*[float(p) / 255 for p in parts[:3]], float(parts[3]) if len(parts) > 3 else 1)


def to_lch(rgb):
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    b = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return L, math.hypot(a, b), math.atan2(b, a)


def from_lch(L, C, h):
    """The nearest colour a screen can show, by lowering the chroma."""
    while True:
        a, b = C * math.cos(h), C * math.sin(h)
        l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
        m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
        s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
        rgb = (4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
               -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
               -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
        if C < 0.002 or all(-0.0005 <= c <= 1.0005 for c in rgb):
            break
        C *= 0.95
    rgb = [min(1, max(0, c)) for c in rgb]
    return [12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055 for c in rgb]


def written(rgb, alpha):
    v = [round(c * 255) for c in rgb]
    return '#%02x%02x%02x' % tuple(v) if alpha == 1 else 'rgba(%d, %d, %d, %g)' % (*v, alpha)


def change(text, how):
    """The dark twin of a colour used as paper, ink or line; the same
    text when it stays."""
    c = parse(text)
    if not c:
        return text
    L, C, h = to_lch(c[:3])
    if C < 0.012:   # greys lean a little to blue, as the page does
        C, h = 0.012, math.radians(265)
    new = None
    if how == 'paper' and L > 0.75 and C < 0.1:
        new = 0.17 + (L - 0.8) * 0.6, min(0.03, C * 0.7)
    elif how == 'ink' and L < 0.66:
        new = 0.93 - max(0, L - 0.2) * 0.38, C * 0.85
    elif how == 'ink' and 0.8 < L < 0.97 and C < 0.05:   # an empty star
        new = 0.45, C
    elif how == 'line' and L > 0.75 and C < 0.09:
        new = 0.4, min(0.05, C)
    elif how == 'line' and L < 0.42:
        new = 0.88 - L * 0.2, C * 0.85
    return written(from_lch(new[0], new[1], h), c[3]) if new else text


# ---------- Rules ----------

def use(prop):
    """What a property's colours are used as."""
    if prop.startswith('--'):
        if prop.endswith('-ink'):
            return 'ink'
        return 'paper' if re.search(r'-(sky|tint)$', prop) else None
    if prop.startswith('background'):
        return 'paper'
    if prop == 'color':
        return 'ink'
    if prop == 'fill':
        return 'fill'
    if prop.startswith(('border', 'outline')) or prop == 'stroke':
        return 'line'
    return 'shadow' if prop == 'box-shadow' else None


def twin_value(prop, value):
    how = use(prop)
    if how == 'fill':
        c = COLOR.search(value)
        lch = c and parse(c.group()) and to_lch(parse(c.group())[:3])
        how = 'paper' if lch and lch[0] > 0.75 else 'ink'
    if how == 'shadow':
        # a ring (no offset, no blur) is a line; a pale edge under a button
        # goes dim; a dark one stays
        def one(part):
            ring = re.search(r'(^|\s)0 0 0 \S+', part)
            return COLOR.sub(lambda m: change(m.group(), 'line') if ring or change(m.group(), 'paper') != m.group()
                             else m.group(), part)
        return ','.join(one(p) for p in re.split(r',(?![^(]*\))', value))
    if not how:
        return value
    return COLOR.sub(lambda m: change(m.group(), how), value)


def twin(selector, body):
    """The dark twin of a rule, or '' when nothing changes."""
    if 'quarto-dark' in selector or KEEP.search(selector):
        return ''
    decls = []
    for d in re.split(r';(?![^(]*\))', re.sub(r'/\*.*?\*/', '', body, flags=re.S)):
        if ':' in d:
            prop, value = d.split(':', 1)
            decls.append((prop.strip().lower(), value.strip()))
    # writing on a background that stays keeps its colour
    ground = [v for p, v in decls if p in ('background', 'background-color')]
    stays = (bool(ground) and ground[-1] not in ('none', 'transparent')
             and not re.search(r'var\(--[\w-]+-(sky|tint)\b', ground[-1])
             and twin_value('background', ground[-1]) == ground[-1])
    out = []
    for prop, value in decls:
        if prop == 'color' and stays:
            continue
        new = twin_value(prop, value)
        if new != value:
            out.append(prop + ': ' + new)
    if not out:
        return ''
    sel = ', '.join(DARK + s.strip() for s in re.split(r',(?![^(]*\))', selector))
    return '\n' + sel + ' { ' + '; '.join(out) + '; }'


def darken(css):
    """The stylesheet with a dark twin after each rule that needs one."""
    if MARK in css:
        return css
    out, i, stack = [], 0, []
    token = re.compile(r'/\*.*?\*/|[{}]', re.S)
    start = 0   # where the text since the last brace begins
    for m in token.finditer(css):
        t = m.group()
        if t.startswith('/*'):
            continue
        if t == '{':
            stack.append((re.sub(r'/\*.*?\*/', '', css[start:m.start()], flags=re.S).strip(), m.end()))
        elif stack:
            head, at = stack.pop()
            out.append(css[i:m.end()])
            i = m.end()
            if not head.startswith('@') and not any('keyframes' in s[0] for s in stack):
                out.append(twin(head, css[at:m.start()]))
        start = m.end()
    out.append(css[i:])
    return MARK + '\n' + ''.join(out)


def main():
    if len(sys.argv) > 1 and sys.argv[1].startswith('#'):
        for how in ('paper', 'ink', 'line'):
            print(how, change(sys.argv[1], how))
        return
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    site = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, '_site')
    done = 0
    for folder, dirs, files in os.walk(site):
        dirs[:] = [d for d in dirs if d != 'site_libs']
        for name in files:
            if not name.endswith(('.html', '.css')):
                continue
            path = os.path.join(folder, name)
            with open(path, encoding='utf-8') as f:
                text = f.read()
            if name.endswith('.css'):
                new = darken(text)
            else:
                # the page's own styles are in its body, Quarto's in its head
                head, body, rest = text.partition('<body')
                new = head + body + re.sub(r'(<style>)(.*?)(</style>)',
                                           lambda m: m.group(1) + darken(m.group(2)) + m.group(3), rest, flags=re.S)
            if new != text:
                done += 1
                with open(path, 'w', encoding='utf-8') as f:
                    f.write(new)
    print(f'dark-mode: {done} files given a dark mode')


if __name__ == '__main__':
    main()
