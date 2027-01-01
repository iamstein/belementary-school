# Belementary School: Roadmap

The living record of what has been decided, where the project stands, and what
comes next. Update it in the same commit as any change that moves a step
along, settles a decision or adds an idea. Newest status first; dates are when
something was settled.

## The Project

Free music games for anyone, with no ads, no account and no data collected;
the name is bells plus elementary school. They teach pitch, note reading and
rhythm, and give two instruments to play and record. The website is the
product, and it runs on a phone as it is; an iPhone app is on hold.

The eight games, the tuner and metronome, and six harmonics tools with an overview:

| Game | What it does |
|---|---|
| Pitch Quiz | A bell rings, the child names it; 8 levels, perfect-pitch practice, or relative with Play C and Play scale; bells an octave above the written note |
| Note Quiz | A whole note on treble or bass staff, the child names it, against a clock; each note's record on a staff, and a choice to practice the tricky ones more |
| Rhythm Quiz | Hear It, Tap It, Echo, Fill the Bar, or a mix; drum, wood block or tone |
| Interval Quiz | Two notes ring, going up, going down or together; the child names the step between them, from a fifth and octave at level 1 to all twelve at level 6, with a song hint under each step; piano or bells |
| Read and Play | A song on the staff, one note lit; the child taps its bell |
| Pitch Slider | The game names a note; the child slides to it by ear and presses Go, or sings it; half steps, quarter steps or smooth |
| Bells | 3 shelves of C to C, C4 to C7 (from C2 to C5 up to C5 to C8), grandparents to babies; record, save, send |
| Piano | Recorded grand piano, 1 to 3 octaves, pedal, one note at a time or several; record, save, send |
| Improv (Play) | A band loops chords, bass and a beat from a well-known progression or a song with its tune; you play melody, chords or bass on a pad whose ringed keys fit the chord now; record a pass snapped to the nearest 16th, tap a bar to change its chord, and find chords for a recorded tune |
| Sing | The game plays a note or phrase (8 levels, or steps, arpeggio, leaps or a little tune of 1 to 9 notes in a range you set, each note held 1 to 8 beats), counts in, and you sing it back or along; your voice drawn over bars for the notes, or a needle; each note scored for time in tune, time to get there, average high or low, wobble and overshoot, with timing; a summary of the 10 phrases with a bar for each |
| Tuner (Tools) | Listens through the microphone; guitar, ukulele (high or low G) and baritone ukulele; tap a string to hear it |
| Why Chords Sound Good (Harmonics) | Two notes held together, the upper one moved by step buttons or a slider; a chart joins their matching harmonics in gold and clashing ones in red, and a curve shows how rough every step of the octave is; piano or pure tuning, with harmonics or pure tones |
| Metronome (Tools) | 30 to 240 beats a minute with the Italian tempo name; 1 to 6 beats in a bar, the first accented; beats split in 2, 3 or 4; click, drum or wood block; tap to set the tempo |
| Harmonics Overview (Harmonics) | A moving picture of each instrument's wave linking to its page, a table comparing them, and one chart of every instrument's partials |
| String Harmonics (Harmonics) | One guitar string over a fretboard: pluck it, touch a fret to play a harmonic, see each harmonic's loudness in bell colors |
| Pipe Harmonics (Harmonics) | A tube of air, open like a flute or closed like a clarinet: blow it, open a hole to keep some harmonics, see the air squeezed |
| Bar Harmonics (Harmonics) | A marimba, xylophone, vibraphone or glockenspiel bar from the side: strike it, touch a mark to keep a partial, see the bar bend in its own shapes |
| Drum Harmonics (Harmonics) | A drumhead from above: strike it, touch it anywhere, see each partial's pattern, with the rim always still |
| Gong Harmonics (Harmonics) | A flat gong: strike it, touch it anywhere, see each partial's pattern of still lines and rings |
| Bell Harmonics (Harmonics) | A church bell seen from below: strike it, touch its rim to keep some partials, see how each bends the rim |
| Shepard Tone (Curiosities) | Eight octaves of one note climbing or falling together, the middle loud and the ends silent, so the sound seems to rise forever; steps or a glide, any speed, Play loops until Stop; the trick can be turned off to hear the jump |
| Möbius Chords (Curiosities) | A map of all 78 two-note chords, middle pitch left to right and the step between the notes bottom to top, whose ends join upside down; tap or slide to hear chords, arrows move either note or both, Walk loops round the strip; the same map drawn as a turning Möbius strip |
| Risset Rhythm (Curiosities) | Four beats, each twice as fast as the last, speeding up or slowing down together on a loudness hill, so the beat seems to speed up forever; drum, wood block or click; Play loops until Stop; the trick can be turned off |
| Missing Fundamental (Curiosities) | A note as its first ten harmonics, each tapped on or off while it plays, with the wave they make; without harmonic 1 the wave still repeats at the note's frequency and the note is still heard; presets, Take away one by one, C2, C3 or C4 |
| Beat to Note (Curiosities) | Clicks from 1 to 10,000 a second, doubling at a steady pace over 20, 40 or 60 seconds, so a countable beat blurs into a buzz and becomes a note; Faster, Hold, Slower, a slider for any speed; the speed in hertz and the nearest note; the last second of clicks drawn as lines |
| Triad Prism (Curiosities) | Every chord of three notes in a ring whose cross-section is a triangle, twisted a third of a turn, drawn in 3D (turning, draggable) with three still views; the triangle of gaps (corners one note three times, sides a doubled note, middle the augmented chords on a dashed line); major, minor, diminished and augmented chords as dots in three bell-color bands, others optional; pick a chord by root and kind, move one note a half step (its whole loop drawn), Walk, and three chord patterns to follow; cites Tymoczko 2006 and Callender, Quinn and Tymoczko 2008 |

## Status

- **2027-01-01, My Notes: a time that is quick enough.** A note's speed
  was judged only against the player's usual time, so a quick player's
  1.6-second note counted as slow. Now each game has a time that is
  quick enough for any note, 1.5 seconds in Note Quiz and 2.5 seconds
  from the first ring in Pitch Quiz: a note is measured against the
  player's usual time or that, whichever is longer. Considered and left
  for later, at Andy's choice: also requiring Solid notes to be under a
  ceiling, so a child slow on every note does not see them all as Solid.
- **2026-12-29, Dark mode for the whole site**, at Andy's request. A
  switch in the navbar turns it on and off, remembered on the device; a
  first visit follows the phone's or computer's own setting. Quarto's
  parts of the page come from `dark.scss`. The games' colors are still
  written once, for light mode: `_scripts/dark-mode.py` runs after each
  render and gives every rule a dark twin. The bells, the piano keys and
  the instruments keep their colors. What scripts draw on a canvas picks
  its color with `Shade(light, dark)` from `theme-switch.html`, and SVG
  drawn by scripts has its dark colors at the end of `styles.css`.
- **2026-12-25, Transcribe: play back and export**, at Andy's request.
  Play it back plays what was found, melody on the piano and chords on the
  guitar, each turned on and off beside it, melody on and chords off at
  first. Export writes both, whatever is switched on, as a Uke Skywalker
  song file (`songs/*.qmd` in that repository): title, artist, key, then a
  line for each phrase, `[G] [C] | 1 2 3  5. 1`, with that site's number
  marks and chord spelling, to copy or save. A phrase ends at a silence of
  0.7 seconds. The words are left to be typed in.
- **2026-12-24, Transcribe** (Tools), at Andy's request: listens to a
  song through the microphone, or plays a song file and listens to it
  straight from the file, and shows the key, the chord sounding now and
  the melody as it goes. The key comes from the notes heard over the last
  twenty seconds or so, matched to the Krumhansl-Kessler major and minor
  profiles; the chord from the last third of a second, matched to chord
  shapes with chords of the key a little preferred, a new chord shown
  only after it has won three times running; the melody either from the
  tuner's pitch (One voice) or from the strongest run of five harmonics
  between E3 and E6 (Whole song). The picture is a scrolling roll of
  notes in the bells' colors, the key's rows shaded, the chords along
  the bottom, with a slider to look back after Stop. Notes can be named
  by letter, scale number or do re mi. Andy weighed "Listen" and "Listen
  and Transcribe" for the name; it is Transcribe in the menu for now. On
  two made-up test songs in G major (G, D, Em and C, the tune above the
  chords in one and among them in the other) it found the key, all twelve
  chord changes and every melody note in the right octave; eight
  softened harmonics, tried first, put a quarter of the notes an octave
  low. `games/voice-mic.js` now gives Transcribe the microphone as a
  sound node (`VoiceMic.source()`). Not yet tried on a real recording or
  through a real microphone.
- **2026-12-31, My Scores remembers whose scores to show**, at Andy's
  request, on each device.
- **2026-12-31, a Note Quiz chart for each clef**, at Andy's request:
  treble, bass, and games with both.
- **2026-12-31, scores wait until the sheet has them**, at Andy's request:
  setting up his sheet, the page said Sent while nothing arrived. A game is
  now marked as sent only when the script answers that it has it. Otherwise
  it waits and goes again, the game's page says how many are waiting, and
  My Scores has a list of what to check.
- **2026-12-31, a shorter menu bar**, at Andy's request: My Scores is Scores
  there, and More to Explore and About share a More menu, so the site's
  name fits on a tablet on its side.
- **2026-12-31, My tricky notes in Pitch Quiz**, at Andy's request: the
  same Practice setting as Note Quiz, by the same rule, now shared in
  `games/note-tries.js`. Each note is drawn as it comes up, so a miss
  counts at once. Its games are on Pitch Quiz's one chart.
- **2026-12-31, American spelling** through the whole site, its code and
  these notes, at Andy's request.
- **2026-12-31, chart points colored by level**, at Andy's request: one
  rainbow for every game on My Scores, red for level 1
  to violet for level 8, with a key above the charts. Pitch Slider's step
  sizes and hand-picked notes take the levels they stand in for. Note Quiz
  and Read and Play have no levels, and are gray.
- **2026-12-31, one Note Quiz chart**, at Andy's request: games of My
  tricky notes are charted with the even mix, no longer apart. A point's
  tooltip still says which it was.
- **2026-12-31, My Scores on the home page**, at Andy's request: the last
  tile under Practice, after Sing, as well as in the navbar.
- **2026-12-30, two octaves of Bells on a phone on its side**, at Andy's
  request. The bells shrink to fit two shelves in the screen's height, the
  shelves' names go, and the menu bar scrolls away with the page.
- **2026-12-30, Bells side by side**, at Andy's request: a Shelves setting
  puts the two lower shelves in one row, low to high, with the babies
  above, on any screen at least 600 pixels wide. Stacked is still the start.
- **2026-12-30, Pitch Quiz follows each note too**, at Andy's request: My
  Notes under its settings, laid out like the bells, with the note each is
  most often taken for (`pitch-quiz-tries-1`). `games/note-tries.js` holds
  the rules and the keeping of tries for both quizzes. Pitch Quiz
  dealt its notes evenly until 2026-12-31.
- **2026-12-30, Note Quiz follows each note**, at Andy's request. Every
  first answer is kept by player, clef and note (`note-quiz-tries-1` in
  the browser, the newest 50 for each note), with its time, unless the
  page was hidden. My Notes, under the settings, colors each note on the
  staff by how it is going. Practice, a new setting, is an even mix, as
  before, or My tricky notes, which draws notes 40% evenly and 60% by
  misses and slowness over the last 20 tries, slowness being against the
  player's own usual time. The numbers to adjust are in `TRICKY` and
  `RULES` in `games/note-tries.js`. Tricky games have their own best score.
  Decided against: a table with chances and time windows, and sending
  each try to the Google Sheet.
- **2026-12-30, what the My Scores charts measure**, at Andy's request.
  Note Quiz's chart shows notes named a minute times the share right.
  The games with levels show the level times the share right, so a harder
  level counts for more and a poor game on it does not. Pitch Slider's
  three step sizes stand in for levels, and hand-picked Pitch Quiz notes
  and Sing exercises count as the nearest level. Read and Play stays a
  percent, as its songs have no level. The numbers are worked out from
  the kept rows, so older games are charted too, except Note Quiz games
  with no clock, which only keep their time from this date.
- **2026-12-30, My Scores reads the Google Sheet back.** Andy found games
  in the sheet missing from the charts: each device charted only its own.
  With a sheet set, the page now copies the sheet's lines to the device
  when it opens. The script has to be updated once (Update the Script on
  the page), and until then the page says so. The cost: the link and
  secret word now let someone read the Scores tab as well as add to it.
  The script refuses to be read while its word is still `change-me`.
- **2026-12-22, My Scores**, at Andy's request: a record of scores across
  the games, without the site holding anyone's data. `games/scores.js`
  keeps a row for each finished game in the browser on the device (date,
  player, game, level, score, stars, the game's settings in words), with
  a "Playing as" choice and a link under each game that keeps scores.
  The My Scores page (`scores.qmd`, in the navbar) has the players,
  a chart for each game and a table, a CSV download and restore, and an
  optional Google Sheet of the family's own: a short Apps Script they
  paste into their sheet and deploy as a web app, whose link and secret
  word are kept on each device and never in the site. A setup link
  (scores.html#sheet=…&key=…) sets up another device, after asking;
  only script.google.com links are accepted. Sing, Pitch Slider and
  Pitch Quiz kept scores first, and Note, Rhythm, Interval and Chord
  Quiz and Read and Play since 2026-12-29; Pitch Quiz's own earlier history was
  copied in. Decided against: accounts or a server of the site's own
  (passwords, privacy, and children's data), and a spreadsheet in git
  (a GitHub token in the browser).
- **2026-12-18, a link preview for every page**, at Andy's request: a
  link to Sing on Facebook showed the home page's picture. Every page
  with a home-page tile now has its own picture, drawn by
  `_scripts/make-share-image.py` from the tiles in `index.qmd`: the
  same classroom, with the page's name in chalk on the board, the
  tile's picture large in a ring of the tile's color, the tile's line
  beside it, and the teacher's pointer on the picture. After rendering,
  `_scripts/share-pages.py` sets each page's preview picture and its
  description (the tile's line, then the site's) in place of the home
  page's. Pages with no tile (About, Explore) keep the home page's.
- **2026-12-18, Sing: the count starts on the lead-in's last note.**
  Andy found the count-in wrong on arpeggios. On phrases of more than
  one note the four clicks had played over the phrase itself, starting
  with its first note when it was four beats long, or partway through
  a longer one, so there was no count of its own and the clicks on
  every beat fell out of step with the bars. Now the phrase leads up to
  1, its last note rings through the four clicks, and the clicks before
  it are counted back from that 1. On iPhones: if the sound engine
  stops when the microphone comes on, Sing, Find my range and Pitch
  Slider say so instead of waiting, and the engine's playback session
  no longer cuts off an open microphone. The instructions recommend
  wired headphones over Bluetooth for Sing along.
- **2026-12-18, Sing: Find my range**, at Andy's request. A button by
  the Range menus listens for the lowest comfortable note, held for a
  second, then the highest, and sets the range to the notes between. A
  highest note no higher than the lowest is not taken. Comes from a talk
  about how to practice: a comfortable range, Sing along before Listen,
  then sing, phrases as well as single notes.
- **2026-12-18, Pitch Slider: answer by singing**, at Andy's request. A
  new Answer setting, Slide or Sing. On Sing, the knob follows the voice
  (moved by octaves to fit, no letters), and a pitch held within 40
  cents for a second is the guess, judged with the usual tries and
  stars. Any octave counts; Steps sets how near (50, 25 or 12 cents).
  After a wrong guess it listens again once the voice has stopped for
  0.4 s; Play C and Play scale stop the listening; each new note listens
  by itself once the microphone is allowed. The microphone code moved
  from Sing into `games/voice-mic.js`, which both pages load.
- **2026-12-18, Sing: the lead-in's last note rings through the count**,
  at Andy's request: when the phrase played before singing is shorter
  than the four-beat count (one or two notes), its last note now sounds
  until just before the singing starts, instead of stopping after two
  beats. A piano note still fades as a piano does; Hum holds steady.
- **2026-12-18, Sing: Automatic only for gold, and Back**, at Andy's
  request: on Automatic the next phrase starts by itself only after a
  try of 90 points or more; below that the game waits for Try again or
  Next. A ◀ Back button goes to the phrase before, showing its last try;
  Next then steps forward through phrases already sung before making a
  new one.
- **2026-12-18, Sing: medals, Next by itself, a count over the
  phrase**, at Andy's request. The first try at a phrase earns a gold
  (90 points or more), silver (75) or bronze (60) star, and the end of
  the game counts each kind. A new Next setting, Automatic by default,
  starts the next phrase 2.5 s after a try unless nothing was heard;
  Press Next waits as before. The four count-in clicks now fall on the
  last four beats of the phrase (or lead-in) as it plays, rather than
  after it, and singing starts on the next beat; on Listen, then sing,
  the phrase's last note stops 0.35 s early so the microphone does not
  take it for the singer. The clicks are noise bursts with no pitch,
  brighter on beat 1, and four circles light 1, 2, 3, 4 with them, as in
  Rhythm Quiz, and keep counting while you sing.
  The phrase played to listen to (before singing, the Whole phrase
  lead-in, and Hear it) goes at one beat a note and two for the last,
  whatever Hold is, so a long Hold does not make the listening long; the
  playhead moves over the sung-length bars in step with it.
- **2026-12-18, Sing: one graph, and a range of one note**, at Andy's
  request: the strip of cents under the bars is gone, leaving the bars
  with the voice over them (now a little taller). The range may be a
  single note, lowest and highest the same, to practice one pitch; it
  was kept four half steps wide before.
- **2026-12-18, Sing: range starts at G2 to E4**, at Andy's request, for
  now. A range saved as the old start, C4 to C5, gives way to it. A
  range of one's own is now remembered; it was not before, since the
  saved range was checked before the range menus were filled in.
- **2026-12-18, Sing: Hold, Lead-in, Next starts singing, one chart fewer**, at
  Andy's request: a Hold setting sets how many beats each note lasts (1,
  2, 3, 4, 6 or 8; the last note at least 2), and each level sets a
  starting Hold (level 1 four beats, levels 2, 3, 4 and 7 two, levels 5,
  6 and 8 one). Next starts the next phrase at once, as if Sing had been
  pressed. The end-of-game chart of high or low by pitch is gone, since
  the bars and table show it. Sing moved from Play to Exercises, after
  Pitch Slider in the menu and the Practice tiles (violet), at Andy's
  request; Uke Skywalker's tile is teal again. Sing along has a Lead-in setting: Whole phrase
  (the default, so it is heard once before singing along), First note
  (held through the four clicks), or Clicks only.
- **2026-12-18, Sing**, a new Play page after Improv, at Andy's request.
  The game plays a phrase and the singer sings it back after four clicks
  (Listen, then sing) or sings along after them (Sing along, which needs
  headphones, since through a speaker the microphone hears the game's
  notes too). Levels 1 to 8 run from one note to a five-note tune;
  Phrase (Steps, Arpeggio, Leaps, Any notes) and Notes (1 to 9) can be
  set directly, every phrase in a major key placed in the singer's range
  (C4 to C5 to start). While singing, the voice is a line over the
  notes' bars, each bar as tall as the in-tune band, with a strip of
  cents off beneath, a tuner-style needle, or both. Each note is scored
  every 20 ms: points (share in tune), got there in (into the band and
  held 0.1 s), off by (average once there), wobble (standard deviation)
  and overshoot. A steady delay from 0.15 s early to 0.35 s late is
  forgiven and reported as timing. 70 points on the first try earns a
  gold star. The end of a game sums each phrase's best try, with a bar
  per phrase (tap for its graph again) and a chart of high or low by
  pitch. Any octave (the default) moves a voice an octave or two away
  onto the notes. Sound: piano, flute or Hum (a steady tone). Tested in
  headless Chrome with a synthetic voice through a fake microphone;
  `tools/tuner.js` now offers its detector as `window.TunerPitch`, and
  `MusicToys.ready()` waits for recordings so scheduled notes start on
  time.
- **2026-12-16, Chaos Variations: overview moved down**, at Andy's
  request: his three paragraphs are now "Overview of How It Works", after
  Settings and before How to Use It, so the page opens with the picture
  like every other game page.
- **2026-12-16, Chaos Variations: a time slider**, at Andy's request, like
  the one under a video: it moves along as a track plays and shows which
  note; dragging it while playing jumps there when let go, and playing goes
  on; dragging it while stopped grows and shrinks the path of the track
  last played (both if none), shows the note at that moment with its rings
  and arrow, and sounds each note passed. One note ▸ moves it too.
- **2026-12-16, Chaos Variations: Andy's text at the top, and honesty
  about chaos**: Andy rewrote the paragraphs above the picture: the path
  from its starting point, one note every so many units of the path's time
  (shown for the tune picked), dots and lines making a keyboard, the new
  path from a nearby point playing the first line at or right of its x,
  and that in effect this changes some notes to others from the tune,
  durations kept, much as a random choice would, without chaos. Measuring
  bore this out (borrowed notes hardly ever come in runs), so the section
  claiming phrases move as wholes became "Does It Need Chaos?", which says
  so and describes Bradley and Stuart's 3D nearest-point matching, which
  does move phrases. A "Match by" setting for it was offered, not built.
- **2026-12-16, Chaos Variations: Both button, spacing**: the Both button
  has the same rounded shadow as the others, and the line saying where
  each note came from moved to the bottom of the panel, so the Tune row
  sits right under the Play buttons.
- **2026-12-16, Chaos Variations: paths show what has played**, at Andy's
  request: a path shows only what has been played (both start empty),
  Stop leaves it filled in as far as it got, and playing one track fills
  only that one. The rings sit on the dot of the note sounding (gliding
  rings were tried and dropped). A thin, very
  light gray line always shows the whole tune's path underneath.
- **2026-12-16, Chaos Variations: how it works, above the picture**, at
  Andy's request: three numbered steps (the tune makes a keyboard on the
  line of x, the variation plays it from the magenta path's x, the paths
  drift apart), saying that further right is not a higher note. The page
  joins the harmonics tools as an exception to no paragraph above a game.
- **2026-12-16, Chaos Variations: nested dots, Both button**: the
  variation's dots are smaller and drawn on the tune's, so two notes in
  one place show as a ring of one color round the other (Andy saw the
  first notes differ on Right with no sign of it). The page explains why a
  nudge to the right always changes the first note. The Both button's
  border no longer shows magenta under its black half.
- **2026-12-16, Chaos Variations: two plain colors, paths that grow**, at
  Andy's request: the paths are solid black and solid magenta at one
  width, magenta drawn over black, with no faint previews (which had made
  gray, pink and a blended dark red). A path playing grows smoothly
  between notes rather than a note at a time. The tune buttons moved down
  into a labeled Tune row with the nudge buttons.
- **2026-12-16, Chaos Variations: together, colors and turning**, at
  Andy's request: ▶ Both plays the tune and the variation at the same time
  (a note both play sounds once). The tune is black and the variation
  magenta everywhere: paths, dots' rings, rows of notes, the rings on the
  notes playing, and the Play buttons (Both is half and half). The
  butterfly is drawn in 3D and turns with a drag (sideways to swing it,
  up and down to tilt it a little), with a Face front button.
- **2026-12-16, Chaos Variations**, a new Curiosity after Triad Prism, at
  Andy's request after a colleague remembered the work: Diana Dabby's
  chaotic mapping (MIT thesis 1995, *Chaos* 1996), which pins a tune's
  notes to a Lorenz path and plays them back along a nearby one. Bach's
  Prelude in C (the paper's 176 notes), Twinkle Twinkle, Ode to Joy and
  Frère Jacques; nudges of 0.001 to 1 either way, or anywhere; the
  butterfly drawn with both paths, the line of x with every note marked
  and an arrow to the note chosen, and the tune and variation as rows of
  notes. It follows the paper's rules, with one change: its paths start
  at (−7, −13, 10) on the butterfly, since from the paper's (1, 1, 1) a
  path circles one wing for its first 1,389 steps here, longer than the 1,000 the tune uses. Bradley and
  Stuart's dance version (*Chaos* 1998, with the Macarena) is credited.
  `MusicToys.soundsAt()` lets a page outside `games/` use the piano.
- **2026-12-16, rainbow stars only in Pitch Slider**, at Andy's request:
  the other games' stars are gold again. The rainbow rule moved from
  `styles.css` into the Pitch Slider page.
- **2026-12-15, rainbow stars**, at Andy's request: a star earned on the
  first try is a rainbow in every game, from one rule in `styles.css`. In
  Pitch Slider only, a right answer on the second try earns a yellow star
  and on the third a blue one, and the end of the game lists how many of
  each, and how many notes had none.
- **2026-12-15, Möbius Chords: tune buttons reordered**, at Andy's
  request: Twinkle Twinkle Little Star Drone and Smoke on the Water on the
  top row, Thirds and Power chords below.
- **2026-12-15, Möbius Chords: the Drone button is now "Twinkle Twinkle
  Little Star Drone"**, at Andy's request.
- **2026-12-15, Beat to Note: the slider is named** "Clicks a second
  (Hz)", under it, at Andy's request.
- **2026-12-15, Beat to Note: up to 10,000 a second, Soft click first.**
  Andy asked for 10,000. Clicks are now placed at their exact time,
  between samples (at 10,000 a second they are under five samples apart,
  and rounding made the gaps uneven); once the clicks come faster than a
  click lasts (900 a second for Soft, 2500 for Sharp) each click is made
  one gap long, so they never overlap and the sound is a pure tone at the
  same average loudness. Above the top of a piano the verdict says so. New
  section "How High It Goes": the piano's top C8, hearing up to about
  20,000 for children and less for grown-ups, and the 22,000 to 24,000
  limit of computer sound. Soft click is now the default and first
  (`beat-to-note-3`).
- **2026-12-15, Möbius Chords: a section on there being no up.** Andy
  noticed that sliding the map turns a slant walk from ↗ into ↘. New
  section "No Up on a Möbius Strip": a slant read two ways (gap up from
  the held note, or up to its next octave), the cut moving as the map
  slides, an ant on the tritone line whose flag comes back pointing down
  (non-orientable), left and right staying put, so ↗ comes back as ↘ like
  a glove, and what moving each way round the strip is like.
- **2026-12-15, Möbius Chords: the half-step button works on walks too.**
  After a walk, an arrow or a tapped spot it reads "↻ A half step higher"
  and moves both notes of the chord up a half step, so the walk's track
  slides one place right, and a walk carries on from there (a slant's held
  note moves up with it). After a tune it still reads "↻ Again, a half
  step higher" and replays the tune. The button now always shows.
- **2026-12-15, Möbius Chords: spots seen from the back are easier to
  see.** They were drawn at 30% opacity, which on the dark gray turned
  their colors muddy; now 80%, still a little smaller than on the front,
  so they keep their own colors and still read as seen through the paper.
- **2026-12-14, Missing Fundamental: vibrato off to start with.** Andy
  found the wobble confusing; the page now suggests turning it on if the
  harmonics sound like separate tones. Saved settings reset once
  (`missing-fundamental-3`).
- **2026-12-14, Missing Fundamental: Only 4, 5, 6 removed** at Andy's
  request, with its paragraph. The low C under that chord was faint at
  best, and Why Chords Sound Good already shows chords from harmonics.
- **2026-12-14, Triad Prism easier to see as a prism.** Andy found the
  triangle hard to see. The faces are now lit from the upper left, so the
  three flat sides come out in different tones; the twelve cross-section
  triangles are bolder; a purple triangle marks the cut through the chord
  playing; and the middle still view, which was the side view, is now that
  cut laid flat, with all the chords in it (about thirty, whose notes add
  to the same number).
- **2026-12-14, Curiosities reordered, with pictures for the chord
  pages.** At Andy's request the tiles and menu run Beat to Note, Missing
  Fundamental, Shepard Tone, Risset Rhythm, Möbius Chords, Triad Prism,
  colored red to blue in that order. Möbius Chords and Triad Prism have
  drawn pictures instead of emoji: a Möbius strip with its twist showing
  (`images/mobius-tile.svg`) and the twisted triangular ring
  (`images/triad-prism-tile.svg`), both colored round in the bell colors,
  drawn by `_scripts/mobius-tile.js` and `_scripts/triad-prism-tile.js`.
- **2026-12-14, Triad Prism, the sixth Curiosity.** Andy asked for the
  three-note version of Möbius Chords, the triangular prism bent into a
  twisted loop, in the same colors and spirit, with a meaningful name.
  Chords are placed by their three gaps (a triangle) and the sum of their
  notes (along the ring); four half steps up is the same gaps from another
  note, so the triangle turns a third of a turn round the ring. The page
  has the ring large with the controls beside it (pick a chord, move one
  note, Walk, Follow chords: the major and minor chain round C+, C major
  up by half steps, and C, A minor, F, G), three still views below, and
  text on reading the prism, the twist, and major and minor round the
  middle. Tile 🔺 in blue after Beat to Note; Curiosities menu entry.
- **2026-12-14, Beat to Note defaults to 20 seconds.** At Andy's request
  the sweep from 1 to 1000 clicks a second takes 20 seconds unless set
  otherwise; the settings key moved to beat-to-note-2 so the new default
  reaches devices that had saved 40.
- **2026-12-14, Möbius Chords map slides sideways.** Andy asked to drag
  the map left and right, since nothing makes C belong on the left. A drag
  slides it (settling on whole columns); what goes off one side comes back
  on the other upside down, names, colors and chord label following (a
  major third that wraps becomes a minor sixth), and the arrows act on
  the map as shown (where a chord shows upside down, ↗ is the canonical
  ↘ and so on). A tap still plays a spot; sliding a finger to hear each
  chord passed was given up for the drag. The strip and the stored chord
  positions are unchanged; only the flat map's drawing is slid.
- **2026-12-14, Möbius Chords slants hold one note.** At Andy's request a
  slant walk (↗ ↘ ↙ ↖) keeps one note fixed the whole way and moves the
  other through all twelve; its track is every chord with the held note,
  one line once round the strip. On the flat map the line changes slant at
  the edge and at the join, and the lit arrow follows, but the held note
  never changes (before, top and bottom were recomputed after each step,
  so the held note could swap at the join). A walk also sounds the same
  from any chord: on a slant the held note keeps its pitch and the other
  goes round its octave; → and ← keep the gap between the notes, dropping
  an octave when they get high. ↑ and ↓ still bounce at the edges.
- **2026-12-14, Smoke on the Water rhythm corrected again.** Andy: the
  second phrase's G comes on the & of 4 of bar 1, and the last B♭ on the &
  of 4 of bar 3 with the last G on the & of 1 of bar 4. B♭, D♭ and C keep
  their spacing after that G (the & of 1, the & of 2, and 3); Andy was
  told that this was the reading taken.
- **2026-12-14, Smoke on the Water rhythm from Andy's count.** Andy
  counted it as "1 2 3, rest, & & & 4, rest, 1 2 3, & &": bars 1 and 3 on
  the beat (G B♭ C on 1, 2, 3), bars 2 and 4 half a beat late (G B♭ D♭ on
  the &s of 1 to 3 and C on 4; then B♭ and G on the &s of 1 and 2). The
  riff is written as a half-beat grid in a comment in the script, the
  form offered to Andy for correcting it.
- **2026-12-14, Möbius Chords trimmed back.** At Andy's request: Heart and
  Soul and Baby Shark removed (they sounded wrong), Wedge removed (the ↑
  arrow and Walk do the same), and Hear it again removed (tapping the spot
  plays it again). The right side holds only the arrow pad and the
  direction's name; the chord's name sits above the map; the tunes are one
  row under the map (Drone, Thirds, Power chords, Smoke on the Water) with
  the tune's name and the gray ↻ half-step button below. Then, at Andy's
  request, the controls on the right were made the height of the map: the
  arrow pad, the direction's name, and the four tunes two to a row with
  the tune's name and the ↻ button under them.
  Smoke on the Water now plays at about 112 beats a minute with the third
  chord of each bar late; Andy is designing the page for a computer
  screen, so the phone layout is not a goal.
- **2026-12-14, Möbius Chords songs.** The tune buttons are now two rows,
  Patterns (Drone, Thirds, Power chords, Wedge) and Songs: Heart and Soul
  (its tune over the bass of C, A minor, F, G, replacing the bare chord
  loop, as Andy asked), Baby Shark (the same four chords; its doo doo doos
  on C land on the line of chords with a C), and the Smoke on the Water
  riff as power chords (Andy's request). Andy stopped a wider set of
  songs (Mary Had a Little Lamb, Jingle Bells, Frère Jacques). Tunes are
  now two voices with their own rhythms, so a bass holds under a moving
  tune. Again, a half step higher moved under the tune's name as a small
  gray ↻ button, since it changes the tune playing instead of choosing one.
- **2026-12-14, Möbius Chords tunes to follow.** Andy found single-line
  songs made no sense on the map (one note at a time stays on the bottom
  row), so a Follow a tune row plays five short pieces in two voices and
  draws their whole track: Twinkle over a C drone (one slanted line),
  thirds up and down the C scale (a ribbon twice round the strip), power
  chords (the 4th and 5th rows, one line on the strip), a chromatic wedge
  from D (straight up, bounced back down) and the Heart and Soul chords in
  A as two-note voicings (a small loop). Steps are solid and leaps of more
  than a whole step dashed; each step is drawn the way the notes really
  move, straight across or over the join. Again, a half step higher
  replays the last tune transposed, sliding the track right. A planned
  sixths tune was dropped: a third and a sixth of the same two notes are
  one spot, so it draws the same track, and the page says so.
- **2026-12-14, Möbius Chords credits its source.** At Andy's request, a
  section, Where the Idea Comes From, cites Dmitri Tymoczko's paper "The
  Geometry of Musical Chords" (*Science* 313, 2006, 72–74) with a link to
  its DOI.
- **2026-12-14, Möbius Chords track dark all the way round.** Andy found
  the track turning light where it crossed onto the strip's dark gray
  back. It is now drawn black everywhere it can be seen, and so are the
  ring and arrow at the chord playing: a spot seen from the back is the
  same spot, the same chord.
- **2026-12-14, Möbius Chords uses a wide screen.** At Andy's request,
  on screens 1000 pixels and wider the tool spreads past the text column
  (Quarto's column-screen-inset, up to 1400 pixels): the map with the
  chord, arrow pad and Hear it again beside it, then the turning strip and
  the three still views in one row. Narrower screens keep the stacked
  layout, the turning strip full width above the three still ones.
- **2026-12-14, Möbius Chords reworked from Andy's notes.** The spots
  are split in bell colors, top half the higher note and bottom half the
  lower, matching Pitch Quiz and Bells; moving one note changes one half.
  The row stripes are plain, the edge a dark line, and the strip light
  gray on its front and dark gray on its back, so the only colors are the
  notes'. Faint lines join each spot to its four one-note neighbors, on
  the map and the strip, to show the strip is the same diamond lattice
  stretched about eight times lengthwise (it is widened a little, BAND
  0.62). In place of the fading trail, the whole track Walk will follow
  from the chord playing is drawn, with a black ring and arrow at the
  chord (pale seen from the back). Up, down and the slants turn round at
  the edge (↑ to ↓, ↗ to ↘, and so on), and the lit arrow follows; the page
  says why the top and bottom edges turn a walk back while the sides join.
  Three still views of the strip (above, side, slant) sit under the
  turning one, redrawn only when the chord changes.
- **2026-12-14, Beat to Note, a fifth Curiosity.** Andy's idea, to
  explain frequency: clicks speed up until they become a note. Each click
  is one sine cycle (sharp at 2500 hertz or soft at 900) written into
  50-millisecond stretches played back to back, so clicks land on exact
  samples up to 1000 a second; quieter as they speed up so the loudness
  holds. The readout names the stage: countable below 12 a second, a buzz
  to 30, then a note with its nearest name. At Andy's request only the strip of
  the last second's clicks is drawn, and Slower sits left of Faster (on
  Risset Rhythm too). The text explains hertz,
  octaves as doubling, and that every note is something moving back and
  forth. Andy said he wasn't sure of the name; Beat to Note is a guess.
- **2026-12-14, Möbius Chords walks any way; Missing Fundamental has
  None.** At Andy's request, the Bottom, Top and Both buttons became an
  eight-way pad round the Walk button: → ← move both notes (along a row),
  ↑ ↓ move them apart or together (two rows), ↗ ↙ the top note and ↘ ↖
  the bottom note (on a slant). Walk keeps the last arrow's way, and an
  arrow pressed while walking turns it; the Walk moves setting is gone.
  The line on the map is now drawn over the spots like the one on the
  strip, both with an arrow into the chord playing, and keeps the last 12
  steps, a full way round in any direction. Missing Fundamental gains a
  None button, every harmonic off.
- **2026-12-14, Möbius Chords: the line drawn whole.** Andy saw the line
  on the strip broken into dashes and gaps. Two faults: a mark's own piece
  of strip, seen at a slant, counted as covering it; and the line's side
  was always taken as the back, so it was drawn faint. Now only other
  parts of the strip hide a mark, a step over the join is drawn once, the
  line fades from newest to oldest, and it keeps one walk round twice (12
  steps, or 24 moving one note). The page says why the walk looks like two
  lines: one line round twice.
- **2026-12-14, Missing Fundamental: middle C first, C5 and C6, and
  vibrato.** Andy found the sound strange, not like one note. Middle C is
  now the first note (settings kept under a new name, so the old C3 choice
  does not carry over), with C2 to C6 offered. A Vibrato setting, on to
  start with, wobbles every harmonic's pitch together by 14 cents five
  times a second, which helps the ear hear them as one note. A new section
  says why steady sine tones sound electronic and why recordings of real
  instruments cannot be used. Not heard by ear.
- **2026-12-14, Möbius Chords is easier to read.** At Andy's request:
  the strip turns any way when dragged (sideways turns, up and down tips),
  and turns by itself about its own middle; a line joins the chords
  played, step by step, on the map (off one edge and back on the other)
  and along the strip; the strip is purple on the map's front and orange
  on its back, so purple runs into orange where the ends join, showing
  its one side. Spots and the line are on the front: faint when seen from
  the back, not drawn behind the strip. The spot colors stay a color
  per step and its upside down, not the note colors used elsewhere.
- **2026-12-14, Missing Fundamental; the four Curiosities are up.** The
  last of the four pages Andy asked for. Ten sine harmonics of C2, C3 or
  C4, falling as 1/n or all as loud; tap a bar to turn one off or on, or
  use All, No 1, No 1 2 or 3, Only 4 5 6 (a major chord implying a low C)
  and Only 1. Take away one by one drops harmonics 1 to 5, two seconds
  apart. The wave below repeats at the same gray lines with or without
  harmonic 1. The text covers phone speakers, old telephones and organ
  pipes, and links to Why Chords Sound Good, the Harmonics Overview and
  Shepard Tone. Nothing on the four pages has been heard by ear yet.
- **2026-12-14, Risset Rhythm.** The third Curiosities page, the
  rhythm version of the Shepard tone. Four beats at once, each twice the
  speed of the one below, doubling in speed over a round of 5 to 30
  seconds (the slider); the slowest fades in and the fastest out, and at
  the round's end the beats are renumbered. Faster or Slower; drum, wood
  block or click; The trick setting as on Shepard Tone. The picture plots
  the last three seconds of hits by speed and loudness. Shepard Tone now
  links to it.
- **2026-12-14, Möbius Chords.** The second Curiosities page. Each
  two-note chord is a spot: its middle pitch across, the step between its
  notes up, the same note at the bottom and an octave at the top, which
  are the strip's one edge. The map spans six half steps, since the right
  edge joins the left upside down (E and G♯ becomes G♯ below E). Tap or
  slide a finger to hear chords, an organ-like made-up tone; move the
  bottom, top or both notes; Walk goes round twice to come back the right
  way up. Below, the strip drawn joined and turning, drag to turn it. Rows
  of one color are a step and its upside down. Credits Dmitri Tymoczko's
  2006 paper.
- **2026-12-14, a Curiosities section, starting with the Shepard Tone.**
  At Andy's request, a new home-page section and navbar menu for sound
  illusions and oddities, just for fun, in `curiosities/`. Andy chose the
  name over Oddities. Planned in this order: Shepard Tone, Möbius Chords,
  Risset Rhythm, Missing Fundamental. Shepard Tone is up: Play loops until
  Stop, Up or Down, steps or a glide, a speed slider; a clock of the twelve
  notes with a count of steps climbed, and the eight octaves as bars on the
  loudness hill; The trick setting plays it with no fading, or one octave
  alone, to hear the jump. At Andy's request the bars' axis reads Frequency, low
  to high, with Loudness along the bottom.
- **2026-12-13, Bells can ring as another instrument.** At Andy's
  request, a Sound setting on Bells: bells to start with, or piano,
  guitar, trumpet or flute, as in Pitch Quiz. MusicToys takes an optional
  o.sound for this, so recorded songs keep their place under the app's
  name and play back in the chosen sound. Bells now remembers all its
  settings (sound, octaves, sharps, names) on the device.
- **2026-12-13, Chord Player plays minor keys.** At Andy's request, a
  Major or minor setting. A minor key's strips are 1m, 2°, ♭3, 4m, 5, ♭6
  and ♭7, counted from the minor home note (in A minor: Am, B°, C, Dm, E,
  F, G): the natural minor scale's chords with the 5 major, as most minor
  songs play it. Black-key minor keys are named C♯, D♯ and G♯. A new
  Minor Keys section explains the major 5 and the diminished 2, with
  three progressions to try. Not done: a choice of minor 5.
- **2026-12-11, Chord Player has a guitar.** At Andy's request, Sound
  offers Guitar beside Piano and Bells, using the nylon-string guitar
  recordings Pitch Quiz and Improv already use, at written pitch. The
  page credits the FluidR3 bells and guitar.
- **2026-12-10, every exercise remembers its settings.** Andy found the
  quizzes reset each visit. Chord, Interval, and Read and Play already
  kept theirs; now Pitch Quiz (notes, octaves, Hear C, instrument, as well
  as Animation and Clear the ear), Note Quiz (clef, ranges, time), Rhythm
  (mode, level, beats, speed, timing, sound, holds) and Pitch Slider (note,
  octave, steps, slider, tries, Hear C) do too, in local storage on the
  device. A saved value is used only if it is still one of the choices, so
  a later change to a page's settings cannot leave it stuck.
- **2026-12-09, Pitch Quiz keeps scores and can clear the ear.** Andy,
  playing level 4 with Hear C off, noticed he was naming notes by their
  step from the one before. Every finished game's score is now kept in the
  browser on this device (localStorage, sent nowhere), and the last 15 with
  the same notes and octaves show in small print under New game, newest
  first; each score's tooltip gives the date, Hear C setting and
  instrument. A new Clear the ear setting, off to start with and
  remembered on the device, plays six random notes over three octaves and
  a pause before each new note, so the last note is hard to hold on to.
  A guide to go up a level: about 27 of 30 for three games running.
- **2026-12-09, notes spelled by convention on the harmonics pages.**
  Andy asked for the usual sharp-or-flat convention. String, Pipe, Bar,
  Drum, Gong and Bell Harmonics now spell each harmonic or partial by its
  step above the open string or lowest note: C's flat seventh is B♭, not
  A♯, a bell's tierce is E♭, and a C♯ string's major third is E♯. A
  spelling that would need a double sharp or flat falls back to the plain
  name. A black key on its own, as in String Harmonics' Note row, goes by
  its commoner name: C♯, E♭, F♯, A♭, B♭. The bell colors are unchanged,
  one color for both names; the Bells and the note games keep their
  names.
- **2026-12-09, String Harmonics tunes to any note.** Andy wondered
  whether the page should allow any note or only the guitar's. It keeps
  the six guitar strings and adds a Note row, C to B: a note a guitar
  string has picks that string, and any other gives a string tuned to it
  between C3 and B3, so C and F, which no open guitar string has, can be
  compared. Why Chords Sound Good points to it. An idea not done yet: two
  strings side by side, such as C and F, with their shared harmonics
  joined.
- **2026-12-09, scales from harmonics.** Andy asked how to work out each
  string harmonic's note, whether the fourth ever shows up, and for a
  section on how a scale relates to harmonics and chords. Why Chords Sound
  Good has three new sections: Which Note Each Harmonic Is (halve the
  number until it is between 1 and 2; a table of harmonics up to 16 with
  cents off the piano), Where the Fourth Comes From (never a harmonic,
  but the step between harmonics 3 and 4, and the fifth upside down), and
  How a Scale Comes from Harmonics and Chords (fifths stacked give the
  pentatonic and major scales; the 4, 1 and 5 chords hold the major
  scale's seven notes, with their pure ratios). String Harmonics and
  Improv link to them.
- **2026-12-08, Improv's scales.** Andy asked for minor pentatonic, full
  major and the minors as well as major pentatonic. Melody scale now has
  major and minor pentatonic, blues, major, natural, harmonic and melodic
  minor, Dorian and Mixolydian, and Scale starts on picks the key's home
  note or its 6, the relative minor (in C, C minor pentatonic for a bluesy
  sound over major chords, or A minor pentatonic for a minor loop). A
  loop that starts on 6m sets it to the 6 (swapping major pentatonic,
  major and Mixolydian for minor pentatonic, natural minor and Dorian,
  and back again for a loop on 1), and two minor loops were
  added: 6m 5 4 5 and a twelve-bar minor blues (6m, 2m, 3m). The pad
  names its scale, notes are spelled for the scale (G♭ in C blues, B♯ in
  C♯ harmonic minor), and a table on the page compares the scales.
- **2026-12-08, Improv.** Andy asked for an improv page under Play: give
  it a chord progression, a bass line or a melody, and play a melody,
  chords or a bass line over it, perhaps recording and snapping to the
  nearest sixteenth note. The design:
  - A band loops 1 to 16 bars, one or two chords a bar: chords (held, on
    the beat, strummed or picked), a bass (long notes, root and fifth, or
    walking) and a beat (drum and wood block, or wood block), at 60 to 132
    beats a minute, straight or swung.
  - Start from eight progressions (four chords, fifties, three chords,
    two chords, minor, twelve-bar blues, the canon, two-five-one) or four
    songs that bring their tune: Twinkle Twinkle, Mary Had a Little Lamb,
    Ode to Joy and Hot Cross Buns. Tap a bar in the loop to change its
    chord; the next bar is picked after each choice.
  - You play melody, chords or bass on a pad, and the band leaves that
    part out. The melody pad has the five pentatonic notes (or all seven)
    in two octaves; the keys of the chord sounding now are ringed and its
    root dotted.
  - Record takes one pass of the loop, after a one-bar count-in if
    stopped or from the next bar if playing, snapped to sixteenths,
    eighths, beats or not at all, replacing the part or adding to it.
    The band then plays the recording in place of its own part, with
    Undo. Recorded chords become the loop's chords; Find chords fits
    chords to a recorded tune or bass line, a half bar at a time, keeping
    1, 4 and 5 ahead and changing only where the notes ask (checked on
    the four songs: it finds their chords, all but one half bar of
    Twinkle).
  - Songs from Uke Skywalker with the loop's chords are listed under it,
    as in Chord Quiz. Everything is remembered on the device.
  - MusicToys can now start and stop notes at a set time on the engine's
    clock, which the band needs, and play the guitar, trumpet and flute.
  - Ideas not done yet: sending a loop as a link, 3/4 time, more songs.
- **2026-12-08, About sends questions to GitHub issues first.** At Andy's
  request, the About page's last section, now Questions, Problems and
  Ideas, asks people to open an issue on GitHub for a question, a problem
  or an improvement, and gives the email address after it.
- **2026-12-08, a top note on Chord Player.** Andy asked for a treble or
  melody note on top of each strip, above the ▲ part, to go with the bass
  note at the bottom. The new white top part plays the chord's root alone,
  counted up from the key's home note, which sits between F♯4 and F5, so
  across the strips the top notes climb the key's scale (with ♭7 for the
  seventh) where a tune is sung. It adds no bass note and does not stop a
  ringing chord, so one finger can hold a chord while another plays a
  tune on top. On a computer it is Shift with 1 to 7; keys are now read by
  where they are on the keyboard, so Shift does not change them.
- **2026-12-08, Why Chords Sound Good links to Music and Measure Theory.**
  At Andy's request the end of Why Some Steps Sound Smooth links to the
  3Blue1Brown video, on its page at 3blue1brown.com, which starts from
  why simple ratios sound good and moves on to a puzzle about fractions.
  It is the one 3Blue1Brown video about music; his Fourier transform
  video uses sound as its example but treats it as a signal.
- **2026-12-08, About says exercises, tools and tutorials.** At Andy's
  request the About page now opens: Belementary School is a set of free
  music exercises, tools, and tutorials for hearing pitch, reading notes,
  keeping rhythm, and learning music concepts (at first "learning about
  cool music concepts", shortened at Andy's request). The name is
  "bell" plus "elementary school."
- **2026-12-08, Bar Harmonics shows every bar at once.** Andy tried a Bar
  switch above each graph and asked instead to see the bars side by side,
  to compare them. The partials' shapes are now a grid, a row for each of
  the four partials and a column for the glockenspiel, the xylophone, and
  the marimba and vibraphone together (they bend alike), each cell the
  bar itself with its arch, bent into that partial with its still points
  marked. The partials chart has a row for each of the same three, on one
  scale against the whole numbers, as on the Harmonics Overview. Which
  Bars Bend the Same Way still lays the three sets of shapes over each
  other. Bar under Settings is again only for the tool at the top; the
  switches above the graphs, live for a few minutes, are gone.
- **2026-12-08, Marimba Harmonics is now Bar Harmonics.** At Andy's
  request, now that it has four kinds of bar, the page is titled Bar
  Harmonics, and its tile, navbar item and Harmonics Overview card say
  Bar. The page moved to `tools/bar-harmonics.qmd`, and the old address,
  `tools/marimba-harmonics.html`, redirects to it.
- **2026-12-08, four bars on Marimba Harmonics, each bending in its own
  shapes.** Andy asked for a glockenspiel bar, which bars share their
  shapes, and the other bars in the tool at the top. Bar under Settings
  now picks Marimba, Xylophone, Vibraphone or Glockenspiel (the old Plain
  bar, kept as Glockenspiel for anyone who had it saved). Each has four
  partials, its own ring time and colors, a resonator tube under all but
  the glockenspiel, and a pitch it might play: C4 for marimba and
  vibraphone, C5 for xylophone and glockenspiel. The carved bars' shapes
  were drawn as the plain bar's until now; `_scripts/bar-shapes.py` now
  works them out with finite elements for a bar whose arch is
  1 − cut·(1 − (|s − ½|/half)³), choosing half and cut to give the
  marimba 1, 4, 10 (arch over the middle 64%, the middle a third as deep)
  and the xylophone 1, 3, 6 (a short arch, 15% deep), and writes
  `tools/bar-shapes.js`. Shapes depend only on the arch's proportions, so
  every plain bar shares the glockenspiel's, a vibraphone bar shares the
  marimba's, the xylophone's differ only a little from the
  glockenspiel's, and the marimba's differ most: its middle swings more
  than its ends, and its cords move out from 0.224 to 0.186 of the way
  in. A new section, Which Bars Bend the Same Way, overlays the three
  sets of shapes. The side-view cards are drawn from the same arches, and
  the Harmonics Overview's table and chart list the xylophone and
  glockenspiel bars, its marimba picture now bending in the marimba's
  own shapes.
- **2026-12-07, Back and Next in Interval Quiz.** At Andy's request, to
  hear a pair again after the game has moved on: **Back**, beside Listen,
  holds the game, goes to the pair before and plays it with its answer
  showing (the first press right after an answer shows that pair, before
  the game moves on), and **Next** comes forward again, carrying on with
  the game from the last pair. The arrow keys do the same. Looking back
  changes no stars.
- **2026-12-07, a bigger picture on the home page.** At Andy's request
  the classroom picture beside the title grew from 18rem to 24rem wide,
  never more than 45% of the row, so the title keeps one line down to the
  narrowest screen that shows it there.
- **2026-12-07, Pitch Quiz can stop the bells swinging.** At Andy's
  request Settings has an Animation row, On or Off, starting On. Off stops
  the swing when a bell rings; it is kept on the device under
  `pitch-quiz-1`, though the game's other settings still start fresh.
- **2026-12-07, a shorter footer.** At Andy's request the footer no
  longer says "free, no ads, no data collected"; the About page still
  says so, under No Ads, No Account, No Data Collected.
- **2026-12-07, a Tools menu, and a fuller Exercises menu.** At Andy's
  request Tuner and Metronome moved from the navbar itself into a Tools
  menu, between Play and Harmonics, and Read and Play and Pitch Slider
  moved into the Exercises menu, after Chord. The navbar is now Home,
  Exercises, Play, Tools and Harmonics.
- **2026-12-07, Pipe Harmonics explains ordinary fingering.** Andy was
  unsure how the page's holes fit with playing notes, so a new section,
  How Finger Holes Change the Note, says that a wide finger hole makes the
  tube act shorter and moves every harmonic up, while the page's small
  holes keep the full length and pick harmonics, as pressing a string to
  a fret differs from touching it lightly. What an Open Hole Does adds that
  a clarinet uses both: finger holes for the length, the register key for
  the harmonic.
- **2026-12-07, the marimba bar is drawn with its arch.** At Andy's
  request the bar at the top of Marimba Harmonics is shaped like a real
  marimba bar: a flat top, full depth near the ends and a long arch
  carved up under the middle, as in the pictures further down the page.
  The arch bends with the bar as it rings, and the cords start at its
  underside. The plain bar stays a straight block.
- **2026-12-07, Mute on the struck and plucked harmonics pages.** At
  Andy's request String, Marimba, Drum, Gong and Bell Harmonics have a
  **Mute** button beside Pluck or Strike: a whole hand laid on the
  instrument, which adds a fast fade (25 a second) to every partial, so
  the picture and the sound die away in about a quarter of a second,
  until the next strike. The status line then says "Muted." The pipe,
  which is blown and stops when Blow is pressed again, has none.
- **2026-12-07, drawings for the Marimba and Bell tiles.** There is no
  marimba emoji, and the wood log did not say marimba, so the tile has a
  drawing (`images/marimba-tile.svg`): wooden bars seen from above, long to
  short, with the cord through their still points, no tubes and no
  mallets, as Andy chose after trying them. The Bell tile's desk bell
  became a drawn church bell (`images/bell-tile.svg`), since 🔔 is the
  Bells tile's, and the Gong tile's coin a drawn gong hanging in its frame
  (`images/gong-tile.svg`). A drawing sits in the tile as an image the height of an
  emoji (`.tile-pic img` in `styles.css`).
- **2026-12-07, Chord Player in every key.** At Andy's request the key
  setting lists all twelve keys. Each chord's letter is counted up the
  scale from the key's, so the names are spelled as in that key: A♭ in E♭,
  not G♯, and C♭ as the ♭7 of D♭.
- **2026-12-07, a rainbow for each section.** At Andy's request each
  section of the home page starts its rainbow again from red, so the
  colors are the same from section to section.
- **2026-12-07, Chord Player.** Andy asked for a Play page for playing
  chords, one button per chord, and was unsure how to give higher and
  lower chords and other bass notes. The answer follows GarageBand's chord
  strips, with the bass row of an accordion: one strip for each chord of
  the key (1, 2m, 3m, 4, 5, 6m, ♭7, named as letters and numbers as in
  Chord Quiz), the chord high, in the middle and low in the top three
  parts, and the bass note alone at the bottom. Holding one strip's bass
  and playing another's chord plays it over that bass, shown as C/G.
  Settings: key (C, G, D, A, E, F, B♭), piano or bells, a bass note with
  every chord or only from the bass row, all together or strummed, and
  stopping on release or ringing to the next chord.
- **2026-12-07, Chord Quiz links to Uke Skywalker.** At Andy's request,
  once a progression is answered the quiz lists Uke Skywalker songs that
  use it, linked to their song sheets, and the foot of the page lists every
  progression with its songs. `_scripts/chord-songs.py` reads the song
  sheets in the ukeskywalker repository beside this one, turns each song's
  chords into numbers from its key (a minor key counts from its relative
  major; sevenths count as the plain chord), and writes
  `games/chord-songs.js`. Songs from the kids' songbook come first, then
  those using only the progression's chords, then those where it is most
  of the song. Andy's songs with family are credited to Andy alone, and
  titles that name family are left out. Run the script again when songs
  are added to Uke Skywalker.
- **2026-12-07, Chord Quiz.** Andy asked for a chord progression quiz.
  The piano plays two, three or four chords in C, always starting on C,
  each with a bass note and moving smoothly to the next, and the child
  enters them chord by chord or picks the progression from a list. Chords
  are named as letters and as Nashville numbers (C 1, F 4, G 5, Am 6m):
  Andy finds plain numbers easier than Roman numerals. Six levels go from
  two chords (1 4, 1 5) to four chords with Dm, Em and B♭, the most common
  progressions coming up most often. Song hints, written from memory: Let
  It Be (1 5 6m 4), Heart and Soul and Stand By Me (1 6m 4 5), La Bamba,
  Twist and Shout, Bad Moon Rising, Blue Moon, Pachelbel's Canon, Hey
  Jude's ending, Amazing Grace, Tom Dooley, Skip to My Lou, Twinkle
  Twinkle. A right answer chimes and moves on, as in Interval Quiz.
- **2026-12-07, Interval Quiz songs follow the notes.** At Andy's request
  the song hints go the way the two notes go. Going down: Für Elise (half
  step), Mary Had a Little Lamb (whole step), This Old Man (minor third),
  Beethoven's Fifth (major third), Eine kleine Nachtmusik (fourth), The
  Flintstones (fifth) and Nobody Knows the Trouble I've Seen (major sixth);
  the tritone, minor sixth, both sevenths and the octave have no
  well-known song going down and show none. Together, the going-up songs
  show. With Any of these, the buttons change with each pair.
- **2026-12-07, Interval Quiz chimes and moves on.** At Andy's request a
  right answer rings a chime, two small made-up bells a fourth apart
  (G6 then C7), and the next pair plays by itself 1.6 seconds later; after
  three misses the answer plays once and the game moves on after 3.4
  seconds. The Next step button is gone.
- **2026-12-07, Why Chords Sound Good.** `tools/chords.qmd` and `.js`, the
  last tile in the Harmonics section and the last item in its menu. Two
  tones of 8 harmonics each (each 0.88 as loud as the one below) are held
  while the upper one moves, so the beats can be heard changing. Roughness
  is the Plomp and Levelt (1965) curve in Sethares's (1993) form, summed
  over every pair of harmonics across the two notes, and the sound uses
  the same harmonics as the model. Its curve has dips at the octave,
  fifth, fourth, both sixths and both thirds (at their pure ratios, such
  as 3.86 half steps for 5 to 4), and none with pure tones. A pair of
  harmonics within 0.9% of each other counts as matched, and the status
  says how fast it beats: about once a second for the piano's fifth from
  C4, about 10 times a second for its major third. With Pure tuning the
  matched pairs do not beat.
- **2026-12-07, Interval Quiz.** `games/interval-quiz.qmd` and `.js`, a
  tile after Rhythm Quiz (every later tile moved one color along) and
  Interval in the Exercises menu. 15 steps a game, three tries each, a
  star for the first try. It plays through `MusicToys.play` from
  `music-toys.js`, so it shares the piano and celesta recordings and their
  tuning with Bells, Piano and Pitch Slider. Each step's button carries the
  bell color of the note it reaches from C, so a fifth is G's teal, as on
  the harmonics pages, and a song whose tune starts with that step going
  up; the songs are named, never played. A wrong answer says whether the
  step is wider or narrower. Played through a whole game in Chrome at
  desktop and phone widths.
- **2026-12-07, Metronome.** `tools/metronome.qmd` and `.js`, a tile after
  the Tuner (the Harmonics tiles each moved one color along) and its own
  navbar link after Tuner. Each tick is booked on the sound engine's clock
  a tenth of a second ahead, so it stays steady; in Chrome every tick came
  exactly 0.250 seconds apart at 80 beats a minute split in three. The
  drum and wood block are Rhythm Quiz's recordings, played higher and
  louder on an accented first beat and quieter on the split ticks. Tap
  sets the tempo from the last four gaps. It stops when the page is
  hidden, since the phone pauses the sound then.
- **2026-12-07, the iPhone app on hold.** Andy put the app on hold and
  chose three things to build next: a metronome, an interval exercise and
  Why Chords Sound Good. Next Steps now lists those, and the app's steps
  moved to their own section.
- **2026-12-07, the Exercises menu.** At Andy's request the navbar's Quiz
  menu is now called Exercises; it still holds Pitch, Note and Rhythm.
- **2026-12-07, Harmonics Overview, tap to strike, and the navbar.** A new
  page, `tools/harmonics-overview.qmd`, is the first tile in the Harmonics
  section and the first item in the Harmonics menu. It has a moving card
  for each instrument (a line for the string, pipe and bar, a shaded
  surface for the drum and gong, the rim for the bell), each linking to
  its page; a table of what vibrates, where it is held, its partials and
  how it sounds; and one chart with every instrument's partials against
  the whole numbers, colored as notes on C. On String, Marimba, Drum,
  Gong and Bell Harmonics, a touch while the instrument is quiet now
  strikes or plucks it right there, and a touch while it rings is a finger
  as before; on the bell the clapper hits the side tapped and the marks
  turn with it. Andy pointed out that a pipe is blown steadily rather than
  struck, so a touch on the pipe is always a hole and only Blow blows it.
  The Marimba page has side-view pictures of a plain bar, a marimba bar,
  a xylophone bar and a vibraphone bar, showing the arch under each. The
  navbar groups the quizzes into a Quiz menu (Pitch, Note, Rhythm), and
  Tuner is its own link beside a Harmonics menu.
  Andy said the drum did not sound like a drum, and that a bass drum or a
  tom would do. It is now tuned like a floor tom, its lowest partial at E2
  rather than G3, its partials fade in half a second or less, each starts
  10% sharp and settles in about a twentieth of a second, and a strike
  adds a short knock of muffled noise. Its shapes and ratios are
  unchanged, so it is still a plain drumhead, and timpani stay described
  in the text.
- **2026-12-07, Pipe, Marimba and Drum Harmonics, and a Harmonics
  section.** The six harmonics tools moved out of Tools into their own
  Harmonics section on the home page, ordered String, Pipe, Marimba, Drum,
  Gong, Bell, and the navbar's Tools menu lists them in that order after
  the Tuner. Andy asked why "String Harmonics" took two lines on its tile:
  a tile has about 154 pixels for its name and "String Harmonics" needs
  156, so the tiles in that section now name just the instrument.
  Drum Harmonics adds a drumhead to `tools/round-harmonics.js`: nine
  partials at the ratios of the Bessel zeros (1, 1.59, 2.14, 2.30, 2.65,
  2.92, 3.16, 3.50, 3.60) on G3, the rim always still, a cream skin
  shaded as the gong is, struck near the rim or in the center. Pipe
  Harmonics and Marimba Harmonics share the new `tools/line-harmonics.js`.
  The pipe is blown, not struck: while Blow is on, each harmonic grows to
  a steady size, and an open hole lowers it for every harmonic that
  squeezes the air there. It is open at both ends like a flute (all
  harmonics, on C4) or closed at one end like a clarinet (odd harmonics
  only, on C3), drawn as a graph of how squeezed the air is above a tube
  of moving dots. The bar hangs on cords at its lowest partial's still
  points and is a marimba bar (1, 4, 10) or a plain bar (1, 2.76, 5.40,
  8.93), struck in the middle, near the end or over a cord; the carved
  bar's shapes are drawn as the plain bar's. Circles under the bars blow
  with that hole open, or strike near the end with a finger on that mark,
  and on narrow screens the picture leaves out marks there is no room for.
- **2026-12-07, Bell Harmonics and Gong Harmonics.** The Harmonic
  Visualizer is now String Harmonics, at `tools/string-harmonics.html`;
  the old address redirects there. Two pages share
  `tools/round-harmonics.js` and `.css`, with the same model as the
  string: a strike starts each partial by how much it moves where it is
  struck, each fades at its own rate, and a finger fades whatever moves
  under it. The bell is seen from below, its rim bending into 2 to 6 bumps,
  with the nine partials of a well-tuned church bell (hum, prime, tierce,
  quint, nominal, deciem, undeciem, duodeciem, upper octave) on a C5
  prime; numbered marks on the rim keep the partials with that many bumps.
  Only the rim is modeled, so the still rings up a bell's side are
  described, not simulated. The gong is a flat plate seen from the front,
  shaded lighter and darker as it moves, with nine partials at a free
  plate's ratios (1, 1.73, 2.33, 3.91, 4.11, 6.30, 6.71, 7.34, 8.94) on C3;
  the shapes are Bessel functions with still rings at roughly a free
  plate's places. Each page has cards of every partial's shape and a
  graph of its partials against a string's harmonics. The partials,
  ratios and ring positions are from memory of the bell and plate
  acoustics literature and want checking against a source.
- **2026-12-07, harmonics over the fret, at true size.** Andy found it
  confusing that the guitar's dots sit between the frets while harmonics
  ring over the fret wires. The dots stay where a guitar has them, and the
  frets where harmonics 2 to 6 ring are now colored in the harmonic's
  bell color, with its number above; the page says to press a colored
  fret. A press counts as the wire on the bridge side of its space, as
  before, and the first quarter of the next space also counts as that
  wire. The string is now drawn at one scale throughout, so a finger on
  fret 12 shrinks the swing to the size of harmonic 2, about a third of
  the pluck, where before each swing was enlarged to stay visible; the
  picture uses the full height to keep small harmonics in sight. Only
  the speed is slowed.
- **2026-12-07, the Harmonic Visualizer explains itself.** The white
  string is drawn thick and the colored harmonics thin, and the opening
  paragraph says the white string's swing is the colored swings added
  together. Under the bars, circles name the frets for each harmonic, and
  tapping one plucks the string with a finger on that fret. New sections
  at the foot of the page: a graph of the frequencies in a pluck; one
  small graph per harmonic with its humps and the frets over its still
  points; the same frequency graph after a finger on fret 12, with the
  stopped harmonics dashed; and harmonics in music around the world, where
  strings and pipes everywhere share whole-number harmonics and bells,
  gongs and the metal bars of a gamelan do not. Andy asked for this as
  western music against eastern; the page puts the line between kinds of
  instrument instead, since a sitar or an erhu has the same harmonics as
  a guitar.
- **2026-12-07, the Harmonic Visualizer explained.** At Andy's request
  the page opens with a short paragraph: press Pluck, then any circle on
  the fretboard. Pressing anywhere in a fret's space, its dot included,
  now counts as that fret, and even a quick tap touches the string for a
  quarter of a second, so every dot gives a clean harmonic. The default
  pluck moved to 93% of the way along, where no harmonic up to the 12th
  comes out faint. Under the bars, bands mark the open string and 1, 2
  and 3 octaves up, and each bar shows its interval above the octave,
  such as +5th, so harmonic 3 reads as an octave and a fifth up; the
  Ringing line says the same in words.
- **2026-12-07, a Harmonic Visualizer.** Andy asked for one guitar string
  to pluck and watch in slow motion, with a finger to put on a fret so the
  string rings at a harmonic, the harmonics shown in bell colors by
  loudness, and the sound to hear. `tools/harmonics.qmd` does this with the
  first 24 harmonics of the string, any of the six guitar strings. Each
  fades at its own rate, faster the higher it is, and a finger held on the
  string fades each one by how much it moves under the finger, so only
  harmonics with a still point there keep ringing. Over a fret the finger
  moves to a harmonic's still point if one lies within 0.9% of the string,
  as guitarists touch it: frets 12, 7, 19, 5, 24, 4, 9 and 16 give
  harmonics 2 to 5, a few others a faint high one, and the rest stop the
  string. The sound is one sine wave per harmonic at its real pitch,
  fading as the picture does; tapping a bar plays that harmonic alone.
  Under the white string, each loud harmonic's own shape is drawn in its
  color, a setting that starts on. Tested in headless Chrome with mouse
  and two-finger touch; the sound has not been heard on a phone.
- **2026-12-07, holding notes in Rhythm Quiz.** Andy asked whether the game
  could tell when a child holds a whole note down for the full bar. It
  always let a hold pass, since only where a tap starts counted. A Hold
  notes setting, off to start with, now also checks how long each tap is
  held, from key-up or finger-up: a note of two beats or more must be held
  for at least three quarters of its length, and no note may run more than
  a third of a beat into the rest after it, so a half note differs from a
  quarter note and a quarter rest. A bar under each tap shows the hold. In
  Echo it counts only with the Tone sound, and with the tone a held tap
  rings while it is held. Tested with rules in Node and with key holds sent
  to headless Chrome; not yet on a phone with a finger.
- **2026-12-07, bell colors in Read and Play.** A Bell colors setting,
  off to start with, draws each note as a circle in its bell's color with
  its name inside, for a beginner to match color to color. Quarter notes
  and shorter are filled circles; half and whole notes are white circles
  with a colored ring, so the two still look different. The letter is
  white or dark, whichever stands out more against the color.
- **2026-12-07, Pitch Quiz controls.** Skip is gone: after three misses
  the right bell glows, which is enough. Play C and Play scale are small
  buttons in a row under Listen, which stays the one big button.
- **2026-12-06, Uke Skywalker by name.** The Play tile and navbar entry
  are called Uke Skywalker and link to its home page, not its kids' songs.
- **2026-12-06, More to Explore moved off the home page.** Chrome Music
  Lab and the two PhET simulations now sit on their own page,
  `explore.qmd`, linked as More in the navbar and in the footer beside
  About. Andy is not yet sure any of them is worth a place on the home page.
- **2026-12-06, the picture on the home page.** The bells-at-school picture
  sits beside the title on a wide screen, 18rem across, moving the tiles
  down by about 90 pixels. On a phone it sits at the foot of the page
  instead, so the tiles stay at the top. The home page writes its own title
  for this and hides Quarto's, through the `home` body class.
- **2026-12-06, a picture for shared links.** A link to the site shared on
  Facebook, LinkedIn or in a message now shows `images/share.png`: the
  singing bells in a classroom, grandmas, grandpas, grown-ups and babies at
  desks, each wearing a note name, while a grandma bell points at C on a
  staff on the chalkboard. `_scripts/make-share-image.py` draws it and has
  Chrome save it as a 1200 by 630 PNG; it needs a Mac for the fonts.
  `_quarto.yml` gives every page the picture and a one-line description.
- **2026-12-06, a steadier, quicker tuner.** Andy found the needle slow to
  move, D3 unreliable and Auto unsure. The tuner now reads 30 times a
  second instead of 15, with no loudness cutoff, so a fading string or a
  quiet phone microphone keeps the needle moving; it works at half the
  sample rate to keep that light. The needle glides on a smoothed value,
  ignores a single stray reading, and lets readings with clarity under 0.9
  nudge it without moving it far. A reading an octave off counts as the
  same note, and Auto keeps its string through a note unless another is
  clearly nearer. Replayed through the site's guitar recordings with a
  phone-like microphone (low end cut, quiet, noisy), the needle moved 4 to
  18 times a second against 0 to 3 before, within about 3 cents, with no
  wrong strings. The D3 trouble itself could not be reproduced from
  recordings; a real guitar on a phone is the test that counts.
- **2026-12-06, a Tools section and a tuner.** `tools/tuner.qmd` listens
  through the microphone and shows, on a dial, how many cents the string
  is from its note, within 5 cents counting as in tune. It knows guitar,
  ukulele, ukulele with low G and baritone ukulele, picks the nearest
  string by itself or measures against one that is tapped, and a tapped
  string plays its note for tuning by ear. The pitch is found with YIN in
  the browser, and nothing is recorded or sent; the About page says so.
  The home page has a Tools section and the navbar a Tools menu. Tested
  with synthetic strings in Node and in desktop Chrome with a stand-in
  microphone; not yet on an iPhone or with a real instrument, where the
  audio session switches to play-and-record while Listen is on.
- **2026-12-06, cents.** Pitch Slider says how far off each guess was in
  cents, on every Steps setting, and the first report of a game says that
  100 cents make a half step. The help text explains cents as well.
- **2026-12-06, home page line.** The line under the title reads "Free
  games for music practice".
- **2026-12-06, colored marks.** Pitch Slider marks a guess that was too
  low in blue and one too high in red, each with a white edge; the note
  itself stays gold. The track turned gray, dark to light, so those three
  are the only colors on it.
- **2026-12-06, C4 first.** The first note of every Pitch Slider game is
  C4, middle C, whenever the Note lists allow it; the rest are drawn at
  random, from any white key in octave 4 to start with.
- **2026-12-06, tries.** Pitch Slider has a Tries list: 1 to 5 wrong
  guesses before a note is shown, or Unlimited; it starts on 3.
- **2026-12-06, one note to practice.** Pitch Slider's Notes and Octaves
  buttons became one Note row with two lists: a letter (any white key, any
  of the twelve, or one note) and an octave number (2 to 6, or any of 3 to
  5), so one note such as A4 can be practiced every round.
- **2026-12-06, Hear C for beginners.** Pitch Quiz's Hear C now starts on
  C and scale, so Play C and Play scale show from the first note for
  someone new to music. Pitch Slider gained the same setting, starting
  off: Play C rings the C at the foot of the asked note's octave, and Play
  scale rings C up to high C from it.
- **2026-12-06, a new game.** Pitch Slider, for perfect pitch: the game
  names a note such as A4, and the child moves an unlabeled slider until
  the piano plays it. The slider covers a different stretch each round.
  Steps sets half steps, quarter steps or smooth (right within a quarter
  of a half step); Notes, Octaves (3 to 5) and Slider width (one or two
  octaves) are settings too. Ten notes a game, three tries each, with too
  high or too low after a miss. `music-toys.js` gained `bend` and `stop`
  so a ringing note can slide with the slider.
- **2026-12-06, the bell names in Pitch Quiz.** The letters on the row of
  bells moved from the knob to under each bell, as big as the scale
  numbers above. The mystery bell still shows ? or its note on the knob.
- **2026-12-06, for relative pitch.** Pitch Quiz has a Hear C setting,
  off by default, that adds a Play C button beside Listen. It rings the C
  at the foot of the mystery note's octave, as often as wanted, at no cost
  in stars; the C key does the same.
  Later the same day it gained a third choice, C and scale, which adds a
  Play scale button ringing C up to high C from the same C (the S key).
- **2026-12-06, latest of the day.** Piano plays one note at a time by
  default: each new note stops the one before, pedal or not. A Notes
  setting, Several at once, brings back chords.
- **2026-12-06, last thing.** The note names on the bells, in Bells and
  Read and Play, are half again as big, on a larger tag above each bell.
- **2026-12-06, later again.** The game pages open with one link back to
  the home page; the row of buttons for the other games is gone.
- **2026-12-06, still later.** Fill the Bar plays nothing unless asked:
  Hear it plays the bar with the gap silent, and a right answer moves on
  without playing the filled bar.
- **2026-12-06, later after midnight.** Tap It runs by itself after the
  first Start: a right rhythm moves on and the next counts itself in, a
  miss counts the same rhythm in again, and a bar with no taps waits for
  Start. Leaving the page pauses it.
- **2026-12-06, after midnight.** Rhythm Quiz plays its notes and taps on a
  recorded drum, with a wood block or the old held tone in a new Sound
  setting. Hear It's three choices now always differ in where notes start,
  since a drum cannot hold a note.
- **2026-12-06, late night.** An About page: no ads, no account, no data
  collected, who made it, the sound credits and a contact email. It is
  linked from the navbar and footer, and can serve as the privacy and
  support page an App Store listing needs. The home page says the games
  are for anyone.
- **2026-12-06, night.** Pitch Quiz's bells ring an octave above the
  octave chosen, as in Read and Play; the other instruments are unchanged.
  Its bell recordings now reach C8.
- **2026-12-06, later in the evening.** In Bells, the top C of one shelf
  and the bottom C of the next are separate bells: only the one played
  swings. Comma and I on the computer keyboard play the top C of their
  shelves; a recording played back swings the bottom C.
- **2026-12-06, evening.** Bells starts at C4 to C7, an octave higher than
  before, nearer the sound of real bells.
- **2026-12-06, after that.** Scripts and stylesheets are fingerprinted at
  publish, after a phone mixed a new page with an old script.
- **2026-12-06, last.** Sound could stop on a phone after leaving the
  browser and coming back. Every game now gets its sound engine from
  `games/phone-audio.js`, which pauses it when the page is hidden and
  builds a new one on the first tap back. Tested in desktop Chrome only.
- **2026-12-06, latest.** Read and Play hides the note names on the staff
  by default and always shows the names on the bells; the Bell names
  setting is gone.
- **2026-12-06, later.** Read and Play's bells sound an octave above the
  written note by default, as most real bells do, with As written to undo
  it; a Sharps setting shows the sharp bells for any song. Twinkle and Ode
  to Joy in D are gone, since Key does the same.
- **2026-12-06.** Read and Play has a Key setting: any song can be moved
  to C, G, D, A, F, B♭ or E♭ (or the minor keys with those signatures), up
  or down, whichever keeps it nearer the staff. Every song plays through in
  every key in the test.
- **2026-12-05, late night.** Read and Play reads sharps and flats: key
  signatures, accidentals with naturals, rests, 3/8, and a row of sharp
  bells for songs that need them. Five harder songs: Twinkle and Ode to Joy
  in D, Happy Birthday in F, Minuet in G and the opening of Für Elise.
- **2026-12-05, later still.** Read and Play has fourteen songs: four as
  buttons, the rest under More songs with a search box. Hear it turns into
  Stop while it plays. The staff now handles 3/4 and 6/8, pickups,
  sixteenths and notes from G3 up, and the shelf of bells grows to fit each
  song. The songs live in `games/songs.js`, written from memory and checked
  only for bar lengths, so a wrong note is possible: listen with Hear it.
- **2026-12-05, late.** Read and Play: Hot Cross Buns, Mary Had a Little Lamb,
  Twinkle Twinkle and Ode to Joy on the treble staff, one note lit at a time,
  played on eight bells from C4 to C5. Note names and bell names can each be
  hidden. It sits between Rhythm Quiz and Bells in every list, so the game
  buttons' colors moved along one: Bells is now blue and Piano indigo.
- **2026-12-05, night.** A String's Modes was built, then hidden: it stays
  at `sound/string-modes.html` but is linked from nowhere. The home page has
  a More to Explore section instead, linking Chrome Music Lab and two PhET
  simulations.
- **2026-12-05, evening.** The home page is a grid of picture tiles, Practice
  and Play, with Uke Songs as a sixth tile; the navbar links each quiz
  directly and keeps Play as a menu. The domain is verified with GitHub.
  Bells gained an Octaves setting (C2 to C5 up to C5 to C8) and a
  high C on every shelf, so each holds eight white bells.
- **2026-12-05, later.** Live at <https://belementaryschool.com>, with HTTPS;
  `www` and the old github.io address forward to it. TrinityMetrics links
  here from its Kids menu, home page and Other Games, and each of its old
  music pages forward to the same game, keeping a shared song's `#song=`
  part. The game files are gone from TrinityMetrics. Steps 1 and 2 below are
  done.
- **2026-12-05.** The games moved here from `music-with-kids/` in
  TrinityMetrics, history included, and publish at
  <https://iamstein.github.io/belementary-school/>. belementaryschool.com is
  registered at GoDaddy but not yet pointed at the site. The TrinityMetrics
  copy is still live and frozen: new work happens here only.

## Next Steps

In order. Each is small enough for one sitting.

1. ~~**Metronome** (Tools).~~ Done 2026-12-07. Beats a minute, beats in a bar with the first
   accented, and the drum, wood block and tone sounds Rhythm Quiz uses,
   timed on the audio clock so it does not drift.
2. ~~**Interval exercise** (Exercises).~~ Done 2026-12-07, as Interval Quiz. Two bells ring, one after the other or
   together, and the child names the step between them, building on Pitch
   Quiz's relative mode.
3. ~~**Why Chords Sound Good** (Harmonics).~~ Done 2026-12-07. Two notes and both sets of
   harmonics on one chart: an octave or a fifth lines many of them up, a
   half step or a tritone leaves them clashing, and the beating can be
   heard.
4. **Finish the name check.** Search "Belementary" at
   <https://tmsearch.uspto.gov>. Consider also registering bellementary.com,
   the likely misspelling.

Done: the domain points at the site (2026-12-05, four `A` records for `@` to
GitHub Pages and `www` to `iamstein.github.io` at GoDaddy, HTTPS enforced;
the domain is verified at <https://github.com/settings/pages> through a
`TXT` record at GoDaddy named `_github-pages-challenge-iamstein`, which stops
another repository claiming it, so leave that record in place), and the
TrinityMetrics copy is retired (2026-12-05).

### On Hold: the iPhone App

Put on hold on 2026-12-07; see Decisions Made. The steps, if it comes back:
a home-screen web app (manifest, icons, a service worker storing the pages
and the 3.4 MB of sounds, to install from Safari's Share menu and work
offline); a free trial wrapped with Capacitor and installed from Xcode with
a free Apple ID; the Apple Developer Program at $99 a year; a GitHub Actions
build on a macOS runner uploading to TestFlight; and a store listing, with
the name, a subtitle such as *Music for Kids: Pitch & Rhythm*, screenshots,
an age rating, and `about.qmd` as the privacy policy and support page.

## Open Decisions

These three matter only if the iPhone app comes back.

- **Seller name.** An individual developer account shows Andy's legal name as
  the seller. Only an organization account, which needs a free D-U-N-S number,
  avoids that.
- **Kids category or not.** The Kids category forbids tracking (already true)
  and needs a parental gate before any link out of the app. Dropping the
  outside links (the Uke Skywalker songbook, GitHub) from the app avoids the
  gate; listing under Education or Music avoids the rule altogether.
- **Math.** Math with Kids stays on TrinityMetrics for now. It could move here
  later if the app grows past music.

## Decisions Made

- **The iPhone app is on hold** (2026-12-07). Everything works on the
  website, and the website runs on a phone, so there is no strong reason
  for an app. Andy tries each page on a phone as it is built.
- **High or Low waits** (2026-12-07). Too basic for Andy and Andy's daughter
  for now; it stays in Ideas for Later.
- **Built for one child first** (2026-12-05). What gets made next is what
  Andy's own child will play. Ideas aimed at other audiences wait.
- **The tuner stays as it is** (2026-12-06). Dedicated tuner apps, and
  clip-on tuners that sense the string's vibration, will beat a web page
  built in a day, so the tuner is kept as a free, ad-free option without
  further work for now. Andy may return to it; see Ideas for Later.
- **No physics explainers** (2026-12-05; the harmonics pages, and Why
  Chords Sound Good, are the exceptions Andy asked for on 2026-12-07). Chrome Music Lab and PhET already
  cover string modes, building a sound from harmonics, spectra and Fourier
  series, free and without ads, so the site links to them. Considered
  and dropped: string modes (built as `sound/string-modes.qmd`, kept hidden),
  build a sound, take a real sound apart, the bell's minor third, why notes
  sound good together, drums and plates.
- **Name: Belementary School** (2026-12-05). "Elementary Music" is already an
  App Store app; "TrinityMusic" reads as religious and collides with Trinity
  College London's music exams. No app, school or web result used
  "Belementary"; belementary.com was registered by someone else in 2016.
- **Own repository and domain** (2026-12-05), not a folder of TrinityMetrics:
  GitHub Pages serves one custom domain per repository, and the app wrapper
  will live here too.
- **No privacy-check hook in this repository** (2026-12-05), at Andy's
  request. The rule against naming family members stays in `CLAUDE.md`.
- **Distance from Prodigies** (2026-12-05). Pitch Quiz was modeled on their
  What Note Is It game, so its bells moved from sky and grass onto the wooden
  shelf Bells uses. Their name appears nowhere in the site or a listing.
- **A star or nothing** (2026-12-05). A right answer after a miss earns no
  star, in every game, as less confusing than half stars.

## Where It Stands Against Other Apps

Checked 2026-12-05, from App Store listings and rating trackers, without
installing anything. Nothing found is free, ad-free, well rated and covers
pitch, notation, rhythm and playing for school-age children:

| App | Price | Gap |
|---|---|---|
| Musical Me! (Khan Academy) | Free, no ads | Preschool level; 4.2 from 11 ratings |
| Prodigies Music Games | 8 games free, rest by subscription | Paywall |
| Easy Music (Edoki) | $3.99, no ads | About 3.8 stars |
| Tenuto | About $5, no ads | Drills for teens and up; 4.7 from about 600 ratings |
| Duolingo Music | Free with ads | Ads unless subscribed |

Belementary School's place is the gap between Musical Me! and Tenuto:
school-age depth, instruments to play and record, and no ads, account or
data.

## Not Yet Checked on a Real Device

- **Transcribe on real music.** Tested only with made-up songs played
  from a file in a headless browser. Check a simple real song from a
  file, then the same song through the phone's microphone from a
  speaker, and one voice singing with One voice on.
- **Read and Play on a phone.** Tested with simulated taps only. Check that
  the staff is readable at phone width and that the bells, about 42 pixels
  wide there, are easy to tap.
- **Sound on Andy's iPhone.** Pitch Quiz once played nothing on his phone,
  and later sound stopped after leaving the browser and coming back. Both
  fixes are in `games/phone-audio.js`, used by every game, and neither has
  been confirmed on the phone itself. To check: play a note, switch to
  another app for a minute, come back and tap again.
- **Tapping in Rhythm Quiz.** Timing was tested with simulated key presses
  only. If taps that feel on the beat are marked wrong, widen the Easy
  tolerance in `tolerance()` in `games/rhythm-quiz.js`.
- **Bells on a phone.** The bells come out about 38 pixels wide; enlarge them
  if they prove fiddly.
- **The Harmonic Visualizer on a phone.** Check that the sound plays,
  that one finger can hold a fret while another plucks, and that the frets
  above 12 are not too close together to hit.
- **The other harmonics pages on a phone.** Check that the pipe's Blow
  sound holds steady without clicks, and that the pipe's holes, the bar's
  marks and the drum's face are easy to hit with a finger.
- **Sing with a real voice.** Tested only with a synthetic voice in
  headless Chrome. Check on Andy's iPhone that the phrase is loud enough
  with the microphone on (iPhones can turn playback down while
  recording), that the timing reads near "on time" when singing on the
  beat, and that 70 points is a fair pass at 50 cents. Also check that
  the sound keeps going when the microphone comes on (if it stops, the
  game now says so after a second and a half), and how Bluetooth
  headphones fare: with the microphone on, an iPhone switches them to
  their phone-call sound and microphone.
- **The tuner with a real instrument.** Tested only with synthetic tones and
  the site's guitar samples. Andy found the first version clearly worse than
  tuner apps; the second has not been tried.

## Ideas for Later

- **Transcribe, next: a chord sheet.** Andy would like the end result to
  be a chord sheet like the ones song sites give: the lyrics with the
  chords over them, and the melody. The chords and melody are there
  already; a sheet needs the beat found, so the chords fall into bars,
  and the words. Words cannot be heard reliably in the browser through
  music, so the plan is for the lyrics to be typed or pasted in, the
  chords placed over them by when each line is sung (a tap at the start
  of each line while the song plays), and the sheet printed or saved to
  Read and Play. Opening a song file to work through it at once, rather
  than while it plays, belongs with this.
- **Sing, next.** Minor
  keys and minor arpeggios; phrases with rhythms other than one beat a
  note; solfège names (do, re, mi) on the bars; songs from Read and Play
  to sing.
- **My Scores, next.** Read the Google Sheet back so My Scores can chart
  a player's games from every device; check the sheet's script with a real Google account.
- **A hundred songs for Read and Play.** No ready-made collection of
  children's song melodies exists. The candidates: PDMX (about 250,000
  public-domain MusicXML scores from MuseScore, children's songs among them,
  quality uneven); the ABC transcriptions of The Everyday Song Book (1927,
  public domain in the US); Ruth Crawford Seeger's American Folk Songs for
  Children on IMSLP; and transcribing well-known songs by hand in batches.
  Any of them needs songs checked by ear; sharps and flats are fine now.
- Download a recorded song as a sound file, not only as a link.
- A bell for each instrument in Pitch Quiz's settings, so the sound choice is
  visible as well as audible.
- More games: intervals, a simple melody echo ("sing it back" on the bells),
  key signatures for older children.
- Narrated instructions, so children who cannot read yet can play.
- A progress view across games, kept on the device.
- **A better tuner, if Andy wants one.** In order: (1) a hidden diagnostic
  view showing live loudness, clarity, raw readings and
  `track.getSettings()`, to see whether Safari really turns off noise
  suppression, the likeliest cause of trouble on low strings; (2) phone
  recordings of each string, a foot or two away, to tune the detector
  against instead of samples; (3) an AudioWorklet so every sample is read,
  a longer window for low strings, and skipping the sharp first moment of
  each pluck.

### Learn, for children who cannot read yet

A Learn section on the home page, teaching through pictures, color and
sound rather than words. Agreed as worth doing on 2026-12-05.

- **Follow the light.** Bells plays a song one note at a time and lights the
  next bell; the child taps the bell that glows. Twinkle Twinkle, Hot Cross
  Buns, Mary Had a Little Lamb, all in the public domain. Later, the light
  goes and the child finds the note by ear. On hold (2026-12-05): Andy's child
  is learning to read music, and a lit bell would allow playing without
  reading the notes. Read and Play, which lights the note on the staff
  rather than the bell, was built instead.
- **High or low.** Too basic for now (2026-12-07). Two bells ring; tap the higher. The faces hint at first
  (babies high, grandpas low), then go, and the notes move closer together.
- **Same or different.** Two short tunes; tap match or no match, then which
  note changed.
- **Rhythm with food words.** 🍎 "ap-ple" is two quick notes, 🍐 "pear" one
  long one, 🫐 "blue-ber-ry" three. Tap along with the spoken word, then the
  pictures fade into notation, leading into Rhythm Quiz.
- **Colored notes on the staff.** Noteheads in the bell colors, so a red
  note is C, fading level by level until the note's place is enough. Leads
  into Note Quiz.
- **Loud and soft, fast and slow.** An elephant plays loud and slow, a mouse
  quiet and fast; tap the one you hear. For the youngest.

## Technical Notes

- **Sounds.** `games/sounds/` holds one recording every three semitones from
  A1 to C7 per instrument, the bells on to C8 (Salamander Grand Piano;
  FluidR3 celesta, guitar, trumpet, flute; all CC BY 3.0). Each file's measured tuning error, in cents,
  sits in `TUNING` in `pitch-quiz.js` and `music-toys.js`; notes in between
  are played by speeding or slowing the nearest recording.
- **iPhone audio.** `games/phone-audio.js` makes the one sound engine each
  page uses. It sets the playback audio session, plays a silent WAV through
  an audio element and starts a one-sample buffer, so sound plays with the
  silent switch on. It pauses the engine when the page is hidden and
  replaces it on the first tap back; each game's `getAudio()` rebuilds its
  own parts on the new engine and keeps the recordings it has decoded.
- **Song links.** Bells and Piano encode a song in the link after `#song=`:
  the name, then each note as three base-36 numbers (time since the last note
  in hundredths of a second, MIDI note, length). Nothing is stored on a
  server.
- **Caching.** GitHub Pages lets browsers keep scripts and styles for up to 10
  minutes. A phone once ran a new page with an old script, so new buttons
  did nothing. The publish workflow now runs `_scripts/version-assets.py`,
  which adds each local script's and stylesheet's fingerprint to its
  links (`read-and-play.js?v=3f9a1c2b7e`), so a page always gets the
  scripts it was built with. The page itself can still be up to 10 minutes
  old.
