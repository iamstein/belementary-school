"""Gives each page with a tile on the home page its own link preview: the
picture _scripts/make-share-image.py drew for it (the classroom, with the
page's name and tile on the board) and the tile's line as the description,
in place of the home page's picture and the site's description.

Run after the site is rendered, as the publish workflow does:

    python3 _scripts/share-pages.py _site

A page whose picture has not been drawn yet keeps the home page's, and is
named in a warning.
"""
import html
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE_URL = 'https://belementaryschool.com/'
TILE = re.compile(r'^\[\[(.+?)\]\{\.tile-pic\} \[(.+?)\]\{\.tile-name\} \[(.+?)\]\{\.tile-note\}\]'
                  r'\(([^)]+\.qmd)\)\{\.tile-(\w+)\}', re.M)


def share_name(page_path):
    """The picture for a page, as games/sing.qmd gives share/games-sing.png,
    under images/."""
    return 'share/' + page_path[:-4].replace('/', '-') + '.png'


def tiles():
    """The home page's tiles for pages of the site: href, name, note, pic
    (an emoji, or a drawing's path), colour, and the page's own title from
    its front matter."""
    with open(os.path.join(ROOT, 'index.qmd'), encoding='utf-8') as f:
        text = f.read()
    out = []
    for pic, name, note, href, colour in TILE.findall(text):
        m = re.match(r'<img src="([^"]+)"', pic)
        with open(os.path.join(ROOT, href), encoding='utf-8') as f:
            t = re.search(r'^title:\s*"?(.*?)"?\s*$', f.read(), re.M)
        out.append({'href': href, 'name': name, 'note': note, 'colour': colour,
                    'title': t.group(1) if t else name, 'pic': m.group(1) if m else pic})
    return out


def set_meta(page, attr, key, value):
    """Sets the content of <meta attr="key">, if the page has one."""
    pattern = re.compile(r'(<meta %s="%s" content=")[^"]*(")' % (attr, re.escape(key)))
    return pattern.sub(lambda m: m.group(1) + html.escape(value, quote=True) + m.group(2), page)


def main(site):
    done = 0
    for t in tiles():
        page_path = os.path.join(site, t['href'][:-4] + '.html')
        image = 'images/' + share_name(t['href'])
        if not os.path.exists(page_path):
            print('share-pages: no page', page_path, file=sys.stderr)
            continue
        if not os.path.exists(os.path.join(site, image)):
            print('share-pages: no picture for', t['href'], '- run _scripts/make-share-image.py',
                  file=sys.stderr)
            continue
        with open(page_path, encoding='utf-8') as f:
            page = f.read()
        url = SITE_URL + image
        alt = ('A grandma bell at the chalkboard, pointing to the picture for %s, with her class of bells'
               % t['title'])
        about = t['note'] + '. Free music games for children and their families. No ads, no account.'
        for attr, prefix in (('property', 'og'), ('name', 'twitter')):
            page = set_meta(page, attr, prefix + ':image', url)
            page = set_meta(page, attr, prefix + ':image:alt', alt)
            page = set_meta(page, attr, prefix + ':description', about)
        page = set_meta(page, 'name', 'description', about)
        with open(page_path, 'w', encoding='utf-8') as f:
            f.write(page)
        done += 1
    print('share-pages: %d pages have their own picture' % done)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '_site')
