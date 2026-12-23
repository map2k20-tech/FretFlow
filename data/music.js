// data/music.js — Core music theory definitions for FretFlow
window.FretFlowData = (function () {
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
// String order: top (high E / string 1) to bottom (low E / string 6)
// MIDI numbers allow exact Web Audio frequency calculation: f = 440 * 2^((midi - 69) / 12)
const TUNINGS = {
standard: {
label: "Standard (EADGBE)",
strings: [
{ name: "E", octave: 4, midi: 64, gauge: "1.5px" },
{ name: "B", octave: 3, midi: 59, gauge: "2px" },
{ name: "G", octave: 3, midi: 55, gauge: "2.4px" },
{ name: "D", octave: 3, midi: 50, gauge: "2.8px" },
{ name: "A", octave: 2, midi: 45, gauge: "3.3px" },
{ name: "E", octave: 2, midi: 40, gauge: "3.8px" }
]
}, 
dropD: {
label: "Drop D (DADGBE)",
strings: [
{ name: "E", octave: 4, midi: 64, gauge: "1.5px" },
{ name: "B", octave: 3, midi: 59, gauge: "2px" },
{ name: "G", octave: 3, midi: 55, gauge: "2.4px" },
{ name: "D", octave: 3, midi: 50, gauge: "2.8px" },
{ name: "A", octave: 2, midi: 45, gauge: "3.3px" },
{ name: "D", octave: 2, midi: 38, gauge: "3.8px" }
]
},
  openG: {
label: "Open G (DGDGBD)",
strings: [
{ name: "D", octave: 4, midi: 62, gauge: "1.5px" },
{ name: "B", octave: 3, midi: 59, gauge: "2px" },
{ name: "G", octave: 3, midi: 55, gauge: "2.4px" },
{ name: "D", octave: 3, midi: 50, gauge: "2.8px" },
{ name: "G", octave: 2, midi: 43, gauge: "3.3px" },
{ name: "D", octave: 2, midi: 38, gauge: "3.8px" }
]
}
};
  // Semitone intervals from the root note
const SCALES = {
major: { label: "Major (Ionian)", intervals: [0, 2, 4, 5, 7, 9, 11] },
minor: { label: "Natural Minor (Aeolian)", intervals: [0, 2, 3, 5, 7, 8, 10] },
pentatonicMajor: { label: "Major Pentatonic", intervals: [0, 2, 4, 7, 9] },
pentatonicMinor: { label: "Minor Pentatonic", intervals: [0, 3, 5, 7, 10] },
blues: { label: "Blues", intervals: [0, 3, 5, 6, 7, 10] },
dorian: { label: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
mixolydian: { label: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10] }
};
  const CHORDS = {
major: { label: "Major Triad", intervals: [0, 4, 7] },
minor: { label: "Minor Triad", intervals: [0, 3, 7] },
power: { label: "Power Chord (5)", intervals: [0, 7] },
maj7: { label: "Major 7th", intervals: [0, 4, 7, 11] },
min7: { label: "Minor 7th", intervals: [0, 3, 7, 10] },
dom7: { label: "Dominant 7th", intervals: [0, 4, 7, 10] },
sus2: { label: "Suspended 2nd", intervals: [0, 2, 7] },
sus4: { label: "Suspended 4th", intervals: [0, 5, 7] }
};
const INLAY_FRETS = [3, 5, 7, 9, 12];
function getNoteName(midi) {
return NOTES[((midi % 12) + 12) % 12];
}
function midiToFrequency(midi) {
return 440 * Math.pow(2, (midi - 69) / 12);
}
  function getPatternNotes(rootNote, mode, patternKey) {
const rootIndex = NOTES.indexOf(rootNote);
if (rootIndex === -1) return [];
const source = mode === "chord" ? CHORDS : SCALES;
const pattern = source[patternKey];
if (!pattern) return [];
return pattern.intervals.map((step) => NOTES[(rootIndex + step) % 12]);
}
return {
NOTES,
TUNINGS,
SCALES,
CHORDS,
INLAY_FRETS,
getNoteName,
midiToFrequency,
getPatternNotes
};
})();
