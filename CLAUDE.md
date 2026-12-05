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

- Every game page opens with the `.game-buttons` switcher: a back link to the
  home page, then one rainbow button per game, a picture and a name each, the
  current game as a `{.is-current}` span. Adding a game means adding its
  button on every game page, a line on `index.qmd` and an entry in the navbar
  in `_quarto.yml`.
- Then the game itself, with no paragraph above it; then `## Settings`, with
  the controls in their own `#xx-options` block; then the instructions.
- A right answer on the first try earns a star, and a right answer after a
  miss earns none.
- Sound must work on an iPhone with the silent switch on: see `getAudio()` in
  any game script.
- Never link to a game or app that shows ads.
- Nothing may copy Prodigies (Preschool Prodigies), and their name never
  appears in the site or an app listing.

## How Sound Works pages

`sound/` holds pages on the physics behind the games, for older children and
parents, where reading is fine. Each opens with a back link to the home page,
then its toy, then the explanation. They have no game-button row, since they
are not games. Adding one means a tile under How Sound Works on `index.qmd`
and an entry in that navbar menu.

## Privacy

The repository is public. Andy's family members are referred to by
relationship and never by name, in pages, commit messages and code comments.

## Writing

Prose follows the writing guide in TrinityMetrics,
`.claude/skills/writing-for-andy/SKILL.md`: plain literal sentences, headings
that name their subject, and none of the machine-prose tics it lists.
