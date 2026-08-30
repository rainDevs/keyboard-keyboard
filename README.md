# Keyboard Keyboard

Browser piano you can play with mouse, touch, or computer keyboard — no music knowledge needed. Built with React + Vite + Web Audio API.

**Live demo:** https://rainDevs.github.io/keyboard-keyboard/

![Vite](https://img.shields.io/badge/vite-8.x-646CFF) ![React](https://img.shields.io/badge/react-19-61DAFB) ![License](https://img.shields.io/badge/license-MIT-green)

## Features

- Polyphonic synth (Web Audio) with 10 instruments: Grand Piano, Acoustic Piano, Clavinet, Electric Piano, Organ, Strings, Brass/Trumpet, Guitar, Bass, Synth
- 7 FX (Reverb, Delay, Chorus, Phaser, Flanger, Compression, Distortion) with per-effect on/off + level 1–10 (10%–100%)
- Two-row QWERTY keyboard split with independent octave shifts (±3)
- Sustain (Space), labels toggle, light/dark theme (persists), help dialog, ripple feedback
- Responsive, works on desktop + mobile touch

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173/keyboard-keyboard/
npm run build    # production to dist/
npm run preview  # serve dist
npm run lint     # oxlint
npm run lint:fix # oxlint --fix (also npm run format)
npm test         # vitest run
npm run test:watch
```

## How to play

### Mouse / Touch
Tap any white or black key.

### Computer keyboard
Layout anchored at **C2 (MIDI 36)**. Two rows cover 25 keys C2–C4 (octave-shiftable):

**Top row — Left hand (C2–B2):**
| Key | Note | | Key | Note |
|-----|------|-|-----|------|
| Q | C2 | | 2 | C#2 |
| W | D2 | | 3 | D#2 |
| E | E2 | | 5 | F#2 |
| R | F2 | | 6 | G#2 |
| T | G2 | | 7 | A#2 |
| Y | A2 | | | |
| U | B2 | | | |

**Bottom row — Right hand (C3–C4):**
| Key | Note | | Key | Note |
|-----|------|-|-----|------|
| C | C3 | | F | C#3 |
| V | D3 | | G | D#3 |
| B | E3 | | J | F#3 |
| N | F3 | | K | G#3 |
| M | G3 | | L | A#3 |
| , | A3 | | | |
| . | B3 | | | |
| / | C4 | | | |

> The help dialog (“?” button) also shows this map in-app.

### Controls
- **Octave:** Left row `↑` / `↓`, Right row `←` / `→` (buttons also). Range ±3 octaves.
- **Sustain:** `Space` or *Sustain* button (hold tail 2–3× longer).
- **Instrument:** dropdown — switching loads a preset FX chain.
- **FX:** tap effect name to enable/disable, use `−` / `+` or slider for level 1–10 (10%–100%).
- **Labels:** toggle note names + key bindings on keys.
- **Theme:** sun/moon top-right (persists to localStorage).

## Project structure

```
src/
  App.jsx              # state + layout (octaves, instrument, fx, theme persist)
  App.css              # pruned styles (~987 lines, dark+light themes)
  main.jsx
  index.css            # tailwind import
  piano/
    notes.js           # NOTE_NAMES, KEYBOARD_MAP, midiToFrequency/NoteName, buildNotes
    AudioEngine.js     # Web Audio graph, instruments, FX bus
    PianoKeyboard.jsx  # white/black key rendering + pointer handling
    useKeyboardInput.js# physical keyboard -> midi mapping
```

## Audio notes
Signal flow per voice: `oscillators -> filter -> gain -> master -> FX bus (distortion→compression→flanger→phaser→chorus→delay→reverb) -> compressor -> destination`. AudioContext is lazy-created on first note (autoplay policy). FX levels are 1–10 (10%–100% wet).

## Env

`.env` is gitignored. Copy `.env.example` → `.env`:

```bash
cp .env.example .env
# fill GITHUB_TOKEN etc. for any scripts that need it
```

## Deploy

GitHub Pages via `.github/workflows/deploy.yml` — pushes to `main` build and deploy `dist/` to `https://rainDevs.github.io/keyboard-keyboard/` (Vite `base: "/keyboard-keyboard/"`).

## Tech

React 19, Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), Oxlint, Vitest 3 + jsdom.

## Credit

developed by: _rainDevs
