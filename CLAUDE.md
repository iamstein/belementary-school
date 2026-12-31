# Claude Code instructions

Belementary School is a Quarto website of music games for elementary-school
children, published to GitHub Pages at belementaryschool.com by
`.github/workflows/publish.yml` on every push to `main`. The games came from
`music-with-kids/` in Andy's TrinityMetrics repository, history included.

## The roadmap

`ROADMAP.md` is the living record of decisions, status and next steps. Read it
at the start of a session on this project, and update it in the same commit as
any change that finishes a step, settles a decision or adds an idea.

## Committing

Commit and push as soon as a change is made and checked, without asking, then
watch the publish run. Andy can revert.

## Game pages

- Every game page opens with a `.back-link` block holding one link back to
  the home page, and no buttons for the other games (removed 2026-12-06 at
  Andy's request). Adding a game means a tile on `index.qmd` and an entry in
  the navbar in `_quarto.yml`. The home page tiles run in rainbow order
  within each section, every section starting again from red (red,
  orange, yellow, green, teal, blue, purple, violet, pink, as `tile-`
  classes in `styles.css`), so a new tile takes the color after the one
  before it, and a tile added in the middle moves the later colors of
  its section along. Every tile has its own
  picture, on the home page and `explore.qmd` together. A page with a
  tile has its own link preview, the home page's classroom with the
  tile's picture on the board: after adding or changing a tile, run
  `python3 _scripts/make-share-image.py` on a Mac and commit
  `images/share/`. The publish workflow's `_scripts/share-pages.py`
  points each page's preview at its picture.
- Then the game itself, with no paragraph above it; then `## Settings`, with
  the controls in their own `#xx-options` block; then the instructions.
  The six harmonics tools (String, Pipe, Bar, Drum, Gong and Bell
  Harmonics), and Why Chords Sound Good, are the exception: Andy asked for a short paragraph above each
  saying what to press. They have their own Harmonics section on the home
  page and Harmonics menu in the navbar, both opening with the Harmonics
  Overview (`tools/harmonics-overview.qmd`), a page with no game that
  compares them; the tiles and menu items name just the instrument so each
  name fits on one line. On every one but the pipe, a touch while the
  instrument is quiet strikes or plucks it at that spot, and a touch while
  it rings is a finger, and a Mute button stills it; the pipe is only
  blown with Blow.
- The navbar has an Exercises menu (Pitch, Note, Rhythm, Interval, Chord,
  Read and Play, Pitch Slider, Sing), the Play menu, the Tools menu (Tuner,
  Metronome, Transcribe), the Harmonics menu and the Curiosities menu. Curiosities
  (`curiosities/`, added 2026-12-14) holds pages of sound illusions and
  oddities, just for fun: Beat to Note, Missing Fundamental, Shepard Tone,
  Risset Rhythm, Möbius Chords, Triad Prism and Chaos Variations, in that order. They follow the usual game-page layout.
- A right answer on the first try earns a gold star, and a right answer
  after a miss earns none, except in Pitch Slider, where the first try
  earns a rainbow star, the second a yellow one and the third a blue one,
  and the end of the game counts each kind, and Sing, where the first
  try earns a gold, silver or bronze star by its points (90, 75, 60).
- A game with a score records each finished game with
  `Scores.record` from `games/scores.js`, calls `Scores.started()` when a
  new game begins, and puts `Scores.bar(root)` under the game; its page
  loads `scores.js` and says so under Keeping Scores. My Scores
  (`scores.qmd`) shows them. Scores stay on the device, or go to a
  family's own Google Sheet, never to anything of the site's.
- Sound must work on an iPhone with the silent switch on, and after leaving
  the browser and coming back: every game gets its sound engine from
  `games/phone-audio.js`.
- Every page has a dark mode. Write a page's styles for light mode only;
  `_scripts/dark-mode.py` adds the dark ones after each render. In a
  script, a canvas color that is not a bell's or an instrument's is
  `Shade('light', 'dark')`, evaluated while drawing, and a new color in
  drawn SVG may need a line at the end of `styles.css`. Look at a new
  page in both modes.
- Never link to a game or app that shows ads.
- Nothing may copy Prodigies (Preschool Prodigies), and their name never
  appears in the site or an app listing.

## Hidden pages

`sound/string-modes.qmd` renders at its address but is linked from nowhere
and kept out of the site search. Physics explainers were dropped on
2026-12-05 because Chrome Music Lab and PhET already do them well, free and
without ads, apart from the harmonics pages Andy asked for; `explore.qmd`, linked from the navbar and footer, points
to those instead.

## Privacy

The repository is public. Andy's family members are referred to by
relationship and never by name, in pages, commit messages and code comments.

## Writing

Prose follows the writing guide in TrinityMetrics,
`.claude/skills/writing-for-andy/SKILL.md`: plain literal sentences, headings
that name their subject, and none of the machine-prose tics it lists. Spelling
is American, such as color, gray, center and practice, in pages, code and
comments.
