// Carols old enough to belong to everyone, arranged here for a music box.
// tune: note:beats. chords: one entry per bar, two halves when there is a dot.
export const CAROLS = [
  { name: 'Silent Night', bpm: 88, meter: 3, pickup: 0, // Franz Xaver Gruber, 1818
    tune: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:6',
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  { name: 'Deck the Halls', bpm: 112, meter: 4, pickup: 0, bells: true, // Welsh, 16th century
    tune: 'G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2',
    chords: 'C C G.C G.C C C G.C G.C G C.G Em.Am D.G C C F.C G.C' },
  { name: 'God Rest Ye Merry, Gentlemen', bpm: 104, meter: 4, pickup: 1, // English, 16th century or older
    tune: 'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2 C5:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:2 G4:.5 F#4:.5 E4:1 A4:2 G4:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 F#4:1 E4:4',
    chords: 'Em Em.C C.D B Em Em.C C.D B Am G Em D G Em.B Em D G.C Em.B Em' },
  { name: 'We Wish You a Merry Christmas', bpm: 132, meter: 3, pickup: 1, bells: true, // English, traditional
    tune: 'D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2 D4:1 G4:1 G4:1 G4:1 F#4:2 F#4:1 G4:1 F#4:1 E4:1 D4:2 A4:1 B4:1 A4:1 G4:1 D5:1 D4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3',
    chords: 'G C A D B Em Am.D G G D A D G D Am.D G' },
];

const STEPS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const parse = (tune) => tune.split(' ').map((n) => { const [, name, octave, beats] = /^([A-G]#?)(\d):([\d.]+)$/.exec(n); return { midi: STEPS[name] + 12 * (Number(octave) + 1), beats: Number(beats) }; });

// Everything a song plays, in seconds: the tune, a broken chord under it, a bass and maybe sleigh bells.
export function compose({ tune, chords, bpm, meter, pickup, bells }) {
  const beat = 60 / bpm, events = [];
  let at = 0;
  for (const { midi, beats } of parse(tune)) { events.push({ t: at * beat, f: hz(midi + 12), d: Math.max(.9, beats * beat * 1.6), g: .3, voice: 'box' }); at += beats; }
  chords.split(' ').forEach((bar, i) => {
    const names = bar.split('.');
    for (let b = 0; b < meter * 2; b++) {
      const name = names[Math.floor(b / 2 / (meter / names.length))], minor = name.endsWith('m');
      const root = 48 + STEPS[name.replace('m', '')], chord = [0, 7, 12, minor ? 15 : 16, 12, 7];
      const t = (pickup + i * meter + b / 2) * beat, first = b === 0 || (names.length > 1 && b / 2 === Math.ceil(meter / 2));
      if (first) events.push({ t, f: hz(root - 12 + (root > 55 ? -12 : 0)), d: beat * 2, g: .3, voice: 'bass' });
      events.push({ t, f: hz(root + chord[b % chord.length]), d: beat * 1.4, g: first ? .13 : .09, voice: 'pluck' });
      if (bells && b % 2 === 0) events.push({ t, d: .09, g: .05, voice: 'bells' });
    }
  });
  return events.sort((a, b) => a.t - b.t);
}
