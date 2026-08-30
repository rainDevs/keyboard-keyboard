import { describe, it, expect } from 'vitest'
import { buildNotes, midiToFrequency, midiToNoteName } from './notes.js'

describe('midiToFrequency', () => {
  it('A4 (69) = 440 Hz', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 5)
  })

  it('A3 (57) = 220 Hz', () => {
    expect(midiToFrequency(57)).toBeCloseTo(220, 5)
  })

  it('C4 (60) ≈ 261.63 Hz', () => {
    expect(midiToFrequency(60)).toBeCloseTo(261.625565, 4)
  })

  it('C2 (36) ≈ 65.41 Hz', () => {
    expect(midiToFrequency(36)).toBeCloseTo(65.40639, 4)
  })

  it('octave doubles frequency', () => {
    expect(midiToFrequency(69) / midiToFrequency(57)).toBeCloseTo(2, 5)
    expect(midiToFrequency(60) / midiToFrequency(48)).toBeCloseTo(2, 5)
  })
})

describe('midiToNoteName', () => {
  it('maps C2, C#2, A4, etc.', () => {
    expect(midiToNoteName(36)).toBe('C2')
    expect(midiToNoteName(37)).toBe('C#2')
    expect(midiToNoteName(48)).toBe('C3')
    expect(midiToNoteName(60)).toBe('C4')
    expect(midiToNoteName(69)).toBe('A4')
    expect(midiToNoteName(71)).toBe('B4')
  })

  it('handles low and high extremes', () => {
    expect(midiToNoteName(0)).toBe('C-1')
    expect(midiToNoteName(21)).toBe('A0')
    expect(midiToNoteName(127)).toBe('G9')
  })

  it('covers all pitch classes in an octave', () => {
    const names = Array.from({ length: 12 }, (_, i) => midiToNoteName(60 + i))
    expect(names).toEqual(['C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4'])
  })
})

describe('buildNotes', () => {
  it('builds inclusive range with correct isBlack and names', () => {
    const notes = buildNotes(36, 48)
    expect(notes).toHaveLength(13) // C2..C3 inclusive
    expect(notes[0]).toMatchObject({ midi: 36, name: 'C2', isBlack: false })
    expect(notes[1]).toMatchObject({ midi: 37, name: 'C#2', isBlack: true })
    expect(notes[12]).toMatchObject({ midi: 48, name: 'C3', isBlack: false })
  })

  it('single note range', () => {
    const notes = buildNotes(69, 69)
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ midi: 69, name: 'A4', frequency: expect.closeTo(440, 3) })
  })

  it('frequencies match midiToFrequency', () => {
    const notes = buildNotes(60, 62)
    expect(notes[0].frequency).toBeCloseTo(midiToFrequency(60), 5)
    expect(notes[1].frequency).toBeCloseTo(midiToFrequency(61), 5)
    expect(notes[2].frequency).toBeCloseTo(midiToFrequency(62), 5)
  })

  it('key is initially null', () => {
    const notes = buildNotes(36, 36)
    expect(notes[0].key).toBeNull()
  })
})
