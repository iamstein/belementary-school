"""Finds the Uke Skywalker songs that use each Chord Quiz progression.

Reads the song sheets in the Uke Skywalker repository (../ukeskywalker,
beside this one, or the folder given as the first argument), turns each
song's chords into numbers from its key, and writes games/chord-songs.js:
for every progression the quiz plays, the songs where it comes up most.

Run it again when songs are added to Uke Skywalker:

    python3 _scripts/chord-songs.py

The quiz's progressions are read from games/chord-quiz.js, so a new one
there gets its songs on the next run.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
UKE = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / "ukeskywalker"
SITE = "https://www.ukeskywalker.com/songs/"
MOST = 8

NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
# (half steps above the key's home note, minor) -> the quiz's number
NUMBERS = {(0, False): "1", (2, True): "2m", (4, True): "3m", (5, False): "4",
           (7, False): "5", (9, True): "6m", (10, False): "b7"}
CHORD = re.compile(r"^([A-G])([#b]?)(m(?!aj))?(.*)$")


def pitch(letter, accidental):
    return (NOTES[letter] + {"#": 1, "b": -1}.get(accidental, 0)) % 12


def number(chord, home):
    """The quiz number of a chord in a key, or None for a chord the quiz
    does not use. Sevenths and other additions count as the plain chord;
    a bass note after a slash is left out."""
    m = CHORD.match(chord.split("/")[0])
    if not m or re.search(r"dim|aug|\+|°", m.group(4)):
        return None
    return NUMBERS.get(((pitch(m.group(1), m.group(2)) - home) % 12, bool(m.group(3))))


def song(path):
    text = path.read_text()
    head = text.split("---")[1] if text.startswith("---") else ""
    field = lambda k: (re.search(r'^%s:\s*"?(.*?)"?\s*$' % k, head, re.M) or [None, ""])[1]
    key = field("key")
    sheet = re.search(r"```\{\.song\}\n(.*?)```", text, re.S)
    km = CHORD.match(key)
    if not sheet or not km:
        return None
    home = pitch(km.group(1), km.group(2))
    if km.group(3):
        home = (home + 3) % 12   # a minor key counts from its relative major
    seq = []
    for c in re.findall(r"\[([^\]\s]+)\]", sheet.group(1)):
        if not CHORD.match(c):
            continue           # a word in brackets, not a chord
        n = number(c, home) or "x"
        if not seq or seq[-1] != n:
            seq.append(n)
    if len(seq) < 2:
        return None
    return {"title": field("title"), "artist": field("artist"), "slug": path.stem,
            "kids": '"kids"' in field("libraries"),
            "difficulty": int(field("difficulty") or 3), "seq": seq}


def family(songs):
    """First names of Andy's family, from the credits of the songs he wrote
    with them ("Andy Stein and ... Stein"). This site never names them, so
    their songs are credited to Andy alone, and a song whose title has one
    of their names in it is left out. The names are only read here, never
    written down."""
    names = set()
    for s in songs:
        for person in re.split(r"\s+and\s+|,\s*", s["artist"]):
            words = person.split()
            if len(words) == 2 and words[1] == "Stein" and words[0] != "Andy":
                names.add(words[0])
    return names


def credit(artist):
    return "Andy Stein" if artist.startswith("Andy Stein") else artist


def count(seq, prog):
    n = len(prog)
    return sum(1 for i in range(len(seq) - n + 1) if seq[i:i + n] == prog)


def main():
    quiz = (HERE / "games" / "chord-quiz.js").read_text()
    levels = quiz[quiz.index("var LEVELS"):quiz.index("function pickProg")]
    progs = sorted(set(re.findall(r"'(1(?: [0-9b]+m?)+)'", levels)), key=lambda p: (len(p.split()), p))
    songs = [s for s in (song(p) for p in sorted((UKE / "songs").glob("*.qmd"))) if s]
    names = family(songs)
    songs = [s for s in songs if not any(re.search(r"\b%s\b" % n, s["title"]) for n in names)]
    out = {}
    for p in progs:
        prog = p.split()
        found = []
        for s in songs:
            k = count(s["seq"], prog)
            if not k:
                continue
            # first, songs from the kids' songbook; then songs that use only
            # this progression's chords; then those where it is most of the
            # song; then the easier to play
            only = all(c in prog for c in s["seq"])
            share = k * len(prog) / len(s["seq"])
            found.append((not s["kids"], not only, -share, s["difficulty"], s["title"], s))
        found.sort(key=lambda f: f[:5])
        out[p] = [{"t": f[5]["title"], "a": credit(f[5]["artist"]), "u": SITE + f[5]["slug"] + ".html",
                   "kids": f[5]["kids"]} for f in found[:MOST]]
        print(f"{p:12} {len(found):3} songs: " + "; ".join(f[5]["title"] for f in found[:MOST]))
    js = ("/* Made by _scripts/chord-songs.py from the Uke Skywalker song sheets:\n"
          "   for each Chord Quiz progression, the songs where it comes up most. */\n"
          "window.ChordSongs = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
    (HERE / "games" / "chord-songs.js").write_text(js)
    print(f"{len(songs)} songs read")


main()
