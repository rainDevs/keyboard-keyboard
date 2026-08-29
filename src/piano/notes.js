const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
]

// Two-row physical keyboard layout, anchored at C2 (midi 36).
// Offset = semitones above C2. Top row covers C2–B2, bottom row C3–C4.
export const KEYBOARD_BASE_MIDI = 36

export const KEYBOARD_MAP = [
  // Top row: C2..B2
  { key: 'q', offset: 0, row: 'top' }, // C2
  { key: '2', offset: 1, row: 'top' }, // C#2
  { key: 'w', offset: 2, row: 'top' }, // D2
  { key: '3', offset: 3, row: 'top' }, // D#2
  { key: 'e', offset: 4, row: 'top' }, // E2
  { key: 'r', offset: 5, row: 'top' }, // F2
  { key: '5', offset: 6, row: 'top' }, // F#2
  { key: 't', offset: 7, row: 'top' }, // G2
  { key: '6', offset: 8, row: 'top' }, // G#2
  { key: 'y', offset: 9, row: 'top' }, // A2
  { key: '7', offset: 10, row: 'top' }, // A#2
  { key: 'u', offset: 11, row: 'top' }, // B2
  // Bottom row: C3..C4
  { key: 'c', offset: 12, row: 'bottom' }, // C3
  { key: 'f', offset: 13, row: 'bottom' }, // C#3
  { key: 'v', offset: 14, row: 'bottom' }, // D3
  { key: 'g', offset: 15, row: 'bottom' }, // D#3
  { key: 'b', offset: 16, row: 'bottom' }, // E3
  { key: 'n', offset: 17, row: 'bottom' }, // F3
  { key: 'j', offset: 18, row: 'bottom' }, // F#3
  { key: 'm', offset: 19, row: 'bottom' }, // G3
  { key: 'k', offset: 20, row: 'bottom' }, // G#3
  { key: ',', offset: 21, row: 'bottom' }, // A3
  { key: 'l', offset: 22, row: 'bottom' }, // A#3
  { key: '.', offset: 23, row: 'bottom' }, // B3
  { key: '/', offset: 24, row: 'bottom' }, // C4
]

export function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function midiToNoteName(midi) {
  const name = NOTE_NAMES[midi % 12]
  const octave = Math.floor(midi / 12) - 1
  return `${name}${octave}`
}

/**
 * Build the list of notes for the keyboard.
 * @param {number} lowestMidi e.g. 36 for C2
 * @param {number} highestMidi e.g. 96 for C7
 */
export function buildNotes(lowestMidi, highestMidi) {
  const notes = []
  for (let midi = lowestMidi; midi <= highestMidi; midi++) {
    const pc = midi % 12
    const isBlack = NOTE_NAMES[pc].includes('#')
    notes.push({
      midi,
      name: midiToNoteName(midi),
      frequency: midiToFrequency(midi),
      isBlack,
      key: null,
    })
  }
  return notes
}
