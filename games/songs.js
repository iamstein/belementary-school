/* The songs for Read and Play, all traditional and in the public domain,
   each written out in C major with no sharps or flats.

   A song is a line of notes: letter, octave, then length, where s is a
   sixteenth, e an eighth, q a quarter, h a half and w a whole, and a dot
   after the length adds half again (q. is a dotted quarter). `meter` is
   the time signature, and `pickup` is how many quarters come before the
   first full bar. The first four are the ones offered as buttons. */
window.READ_AND_PLAY_SONGS = [
  { id: 'buns', name: 'Hot Cross Buns', meter: '4/4',
    notes: 'E4q D4q C4h E4q D4q C4h C4e C4e C4e C4e D4e D4e D4e D4e E4q D4q C4h' },
  { id: 'mary', name: 'Mary Had a Little Lamb', meter: '4/4',
    notes: 'E4q D4q C4q D4q E4q E4q E4h D4q D4q D4h E4q G4q G4h ' +
           'E4q D4q C4q D4q E4q E4q E4q E4q D4q D4q E4q D4q C4w' },
  { id: 'twinkle', name: 'Twinkle Twinkle Little Star', meter: '4/4',
    notes: 'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h ' +
           'G4q G4q F4q F4q E4q E4q D4h G4q G4q F4q F4q E4q E4q D4h ' +
           'C4q C4q G4q G4q A4q A4q G4h F4q F4q E4q E4q D4q D4q C4h' },
  { id: 'joy', name: 'Ode to Joy', meter: '4/4',
    notes: 'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q E4q. D4e D4h ' +
           'E4q E4q F4q G4q G4q F4q E4q D4q C4q C4q D4q E4q D4q. C4e C4h' },

  { id: 'entchen', name: 'Alle meine Entchen (All My Little Ducklings)', meter: '4/4',
    notes: 'C4q D4q E4q F4q G4h G4h A4q A4q A4q A4q G4w A4q A4q A4q A4q G4w ' +
           'F4q F4q F4q F4q E4h E4h D4q D4q D4q D4q C4w' },
  { id: 'sleeping', name: 'Are You Sleeping (Frère Jacques)', meter: '4/4',
    notes: 'C4q D4q E4q C4q C4q D4q E4q C4q E4q F4q G4h E4q F4q G4h ' +
           'G4e A4e G4e F4e E4q C4q G4e A4e G4e F4e E4q C4q C4q G3q C4h C4q G3q C4h' },
  { id: 'clair', name: 'Au Clair de la Lune', meter: '4/4',
    notes: 'C4q C4q C4q D4q E4h D4h C4q E4q D4q D4q C4w ' +
           'C4q C4q C4q D4q E4h D4h C4q E4q D4q D4q C4w ' +
           'D4q D4q D4q D4q A3h A3h D4q C4q B3q A3q G3w ' +
           'C4q C4q C4q D4q E4h D4h C4q E4q D4q D4q C4w' },
  { id: 'birthday', name: 'Happy Birthday', meter: '3/4', pickup: 1,
    notes: 'G3e. G3s A3q G3q C4q B3h G3e. G3s A3q G3q D4q C4h G3e. G3s ' +
           'G4q E4q C4q B3q A3q F4e. F4s E4q C4q D4q C4h.' },
  { id: 'jingle', name: 'Jingle Bells', meter: '4/4',
    notes: 'E4q E4q E4h E4q E4q E4h E4q G4q C4q. D4e E4w ' +
           'F4q F4q F4q. F4e F4q E4q E4q E4e E4e E4q D4q D4q E4q D4h G4h ' +
           'E4q E4q E4h E4q E4q E4h E4q G4q C4q. D4e E4w ' +
           'F4q F4q F4q. F4e F4q E4q E4q E4e E4e G4q G4q F4q D4q C4w' },
  { id: 'london', name: 'London Bridge', meter: '4/4',
    notes: 'G4q. A4e G4q F4q E4q F4q G4h D4q E4q F4h E4q F4q G4h ' +
           'G4q. A4e G4q F4q E4q F4q G4h D4h G4h E4q C4h.' },
  { id: 'macdonald', name: 'Old MacDonald Had a Farm', meter: '4/4',
    notes: 'C4q C4q C4q G3q A3q A3q G3h E4q E4q D4q D4q C4h. G3q ' +
           'C4q C4q C4q G3q A3q A3q G3h E4q E4q D4q D4q C4w' },
  { id: 'row', name: 'Row, Row, Row Your Boat', meter: '6/8',
    notes: 'C4q. C4q. C4q D4e E4q. E4q D4e E4q F4e G4h. ' +
           'C5e C5e C5e G4e G4e G4e E4e E4e E4e C4e C4e C4e G4q F4e E4q D4e C4h.' },
  { id: 'christmas', name: 'We Wish You a Merry Christmas', meter: '3/4', pickup: 1,
    notes: 'G3q C4q C4e D4e C4e B3e A3q A3q A3q D4q D4e E4e D4e C4e B3q G3q G3q ' +
           'E4q E4e F4e E4e D4e C4q A3q G3e G3e A3q D4q B3q C4h.' },
  { id: 'yankee', name: 'Yankee Doodle', meter: '4/4',
    notes: 'C4q C4q D4q E4q C4q E4q D4q G3q C4q C4q D4q E4q C4h B3h ' +
           'C4q C4q D4q E4q F4q E4q D4q C4q B3q G3q A3q B3q C4h C4h' }
];
