"""Adds a fingerprint of each local script and stylesheet to the links in
the built pages, as in read-and-play.js?v=3f9a1c2b7e.

GitHub Pages lets a browser keep a script for up to 10 minutes, so a phone
could load a new page with an old script, whose buttons then did nothing.
With the fingerprint, a changed script has a new address, and each page
always gets the scripts it was built with. Unchanged files keep their
address and stay cached.

Run after rendering: python3 _scripts/version-assets.py _site
"""
import hashlib
import os
import re
import sys

site = sys.argv[1] if len(sys.argv) > 1 else '_site'
link = re.compile(r'(\b(?:src|href)=")([^"?#:]+\.(?:js|css))(")')
hashes = {}


def fingerprint(path):
    if path not in hashes:
        with open(path, 'rb') as f:
            hashes[path] = hashlib.sha1(f.read()).hexdigest()[:10]
    return hashes[path]


pages = changed = 0
for folder, _, files in os.walk(site):
    for name in files:
        if not name.endswith('.html'):
            continue
        page = os.path.join(folder, name)
        with open(page, encoding='utf-8') as f:
            text = f.read()

        def add(m):
            global changed
            url = m.group(2)
            if url.startswith('//'):
                return m.group(0)
            target = os.path.join(site, url.lstrip('/')) if url.startswith('/') else os.path.join(folder, url)
            if not os.path.isfile(target):
                return m.group(0)
            changed += 1
            return m.group(1) + url + '?v=' + fingerprint(os.path.normpath(target)) + m.group(3)

        new = link.sub(add, text)
        if new != text:
            pages += 1
            with open(page, 'w', encoding='utf-8') as f:
                f.write(new)

print('version-assets: %d links in %d pages' % (changed, pages))
