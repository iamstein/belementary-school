# Belementary School

Free music games for elementary-school children, with no ads and no account:
Pitch Quiz, Note Quiz, Rhythm Quiz, Read and Play and Pitch Slider for
learning, Bells and Piano for playing and recording, and Sing, which
listens to you sing a phrase back and scores each note. They run in any browser at
[belementaryschool.com](https://belementaryschool.com), and an iPhone app is
planned.

## Layout

- `index.qmd`: the home page.
- `games/`: one `.qmd` page and one `.js` script per game. `music-toys.js` and
  `music-toys.css` hold the sound, keyboard and recorder that Bells and Piano
  share.
- `games/sounds/`: the recorded instruments, with their credits in its
  README.
- `_quarto.yml`, `styles.css`: the site.
- `ROADMAP.md`: decisions, status and next steps, kept current.

## Working on It

Preview the site with `quarto preview`. Every push to `main` publishes it
through `.github/workflows/publish.yml`.

## License

The code is under the MIT License. The recordings in `games/sounds/` are
CC BY 3.0, credited in `games/sounds/README.md`.
