import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AudioEngine } from './piano/AudioEngine'
import {
  buildNotes,
  KEYBOARD_BASE_MIDI,
  KEYBOARD_MAP,
  midiToNoteName,
  midiToFrequency,
} from './piano/notes'
import { PianoKeyboard } from './piano/PianoKeyboard'
import { useKeyboardInput } from './piano/useKeyboardInput'
import { FX_PRESETS } from './piano/AudioEngine'

const INSTRUMENT_OPTIONS = [
  { value: 'piano', label: 'Piano' },
  { value: 'epiano', label: 'Electric piano' },
  { value: 'string', label: 'Strings' },
  { value: 'orchestra', label: 'Orchestra' },
  { value: 'synth', label: 'Synths' },
  { value: 'leads', label: 'Leads' },
  { value: 'pads', label: 'Pads' },
  { value: 'organ', label: 'Organs' },
  { value: 'clavinet', label: 'Clavs' },
]
import './App.css'

const LOWEST_MIDI = 36 // C2
const HIGHEST_MIDI = 60 // C4
const MAX_OCTAVE_SHIFT = 3

export default function App() {
  const allNotes = useMemo(() => buildNotes(LOWEST_MIDI, HIGHEST_MIDI), [])
  const engine = useMemo(() => new AudioEngine(), [])

  const [octaveTop, setOctaveTop] = useState(0)
  const [octaveBottom, setOctaveBottom] = useState(0)
  const [sustain, setSustain] = useState(false)
  const [showLabels, setShowLabels] = useState(true)
  const [theme, setTheme] = useState('dark')
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
  }, [theme])
  const [instrument, setInstrument] = useState('piano')
  const [fx, setFx] = useState({ ...FX_PRESETS.piano })
  const [fxLevels, setFxLevels] = useState({
    reverb: 6,
    delay: 4,
    chorus: 5,
    phaser: 6,
    drive: 4,
    wah: 7,
    leslie: 6,
  })
  const [pressedNotes, setPressedNotes] = useState(() => new Set())
  const [ripples, setRipples] = useState([])
  const pianoWrapRef = useRef(null)
  const rippleId = useRef(0)

  useEffect(() => {
    engine.setInstrument(instrument)
  }, [engine, instrument])

  useEffect(() => {
    const scaled = Object.fromEntries(
      Object.entries(fxLevels).map(([k, v]) => [k, v / 10]),
    )
    engine.applyFx(fx, scaled)
  }, [engine, fx, fxLevels])

  const { keyByMidi, rowByMidi } = useMemo(() => {
    const kb = new Map()
    const rb = new Map()
    for (const { key, offset, row } of KEYBOARD_MAP) {
      const midi = KEYBOARD_BASE_MIDI + offset
      kb.set(midi, key)
      rb.set(midi, row)
    }
    return { keyByMidi: kb, rowByMidi: rb }
  }, [])

  const rowOffset = useCallback(
    (midi) => {
      const row = rowByMidi.get(midi)
      return (row === 'bottom' ? octaveBottom : octaveTop) * 12
    },
    [rowByMidi, octaveTop, octaveBottom],
  )

  const visibleNotes = useMemo(() => {
    return allNotes.map((note) => {
      const offset = (rowByMidi.get(note.midi) === 'bottom'
        ? octaveBottom
        : octaveTop) * 12
      return {
        ...note,
        key: keyByMidi.get(note.midi) ?? null,
        name: midiToNoteName(note.midi + offset),
      }
    })
  }, [allNotes, octaveTop, octaveBottom, keyByMidi, rowByMidi])

  const shiftRow = useCallback(
    (row, delta) => {
      engine.releaseAll()
      setPressedNotes(new Set())
      const setter = row === 'bottom' ? setOctaveBottom : setOctaveTop
      setter((s) =>
        Math.min(MAX_OCTAVE_SHIFT, Math.max(-MAX_OCTAVE_SHIFT, s + delta)),
      )
    },
    [engine],
  )

  const noteOn = useCallback(
    (midi) => {
      const effectiveMidi = midi + rowOffset(midi)
      const frequency = midiToFrequency(effectiveMidi)
      engine.noteOn(effectiveMidi, frequency, sustain)
      if (pianoWrapRef.current) {
        const rect = pianoWrapRef.current.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        setRipples((rs) => [...rs, { id: (rippleId.current += 1), x, y }])
      }
      setPressedNotes((prev) => {
        const next = new Set(prev)
        next.add(midi)
        return next
      })
    },
    [engine, rowOffset, sustain],
  )

  const noteOff = useCallback(
    (midi) => {
      engine.noteOff(midi + rowOffset(midi))
      setPressedNotes((prev) => {
        if (!prev.has(midi)) return prev
        const next = new Set(prev)
        next.delete(midi)
        return next
      })
    },
    [engine, rowOffset],
  )

  const keyToMidi = useMemo(() => {
    const map = new Map()
    for (const note of visibleNotes) {
      if (note.key && !map.has(note.key)) map.set(note.key, note.midi)
    }
    return map
  }, [visibleNotes])

  useKeyboardInput(keyToMidi, noteOn, noteOff, shiftRow)

  useEffect(() => {
    const handleSpace = (event) => {
      if (event.code === 'Space' && !event.repeat) {
        event.preventDefault()
        setSustain((v) => !v)
      }
    }
    window.addEventListener('keydown', handleSpace)
    return () => window.removeEventListener('keydown', handleSpace)
  }, [])

  useEffect(() => {
    if (!sustain) engine.releaseAll()
  }, [sustain, engine])

  useEffect(() => {
    if (!helpOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setHelpOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen])

  useEffect(() => {
    const releaseAll = () => {
      engine.releaseAll()
      setPressedNotes(new Set())
    }
    const onVisibility = () => {
      if (document.hidden) releaseAll()
    }
    window.addEventListener('blur', releaseAll)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', releaseAll)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [engine])

  const lowestName = midiToNoteName(LOWEST_MIDI + octaveTop * 12)
  const highestName = midiToNoteName(HIGHEST_MIDI + octaveBottom * 12)
  const leftNote = lowestName
  const rightNote = midiToNoteName(KEYBOARD_BASE_MIDI + 12 + octaveBottom * 12)

  const fxList = [
    ['reverb', 'Reverb', 'Adds room depth'],
    ['delay', 'Echo', 'Repeats the sound'],
    ['chorus', 'Shimmer', 'Widens the sound'],
    ['phaser', 'Swirl', 'Sweeping movement'],
    ['drive', 'Warmth', 'Adds grit'],
    ['wah', 'Wah', 'Vocal sweep'],
    ['leslie', 'Spin', 'Rotating speaker'],
  ]

  return (
    <main className="piano-app">
      <div className="top-actions">
        <button
          type="button"
          className="top-btn"
          onClick={() => setHelpOpen(true)}
          aria-label="How to play"
          title="How to play"
        >
          ?
        </button>
        <button
          type="button"
          className="top-btn"
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          aria-label="Toggle light and dark mode"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </div>

      {helpOpen && (
        <div
          className="help-overlay"
          onClick={() => setHelpOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="How to play"
        >
          <div className="help-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="help-close"
              onClick={() => setHelpOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
            <h2>How to Play 🎹</h2>
            <p className="help-intro">
              A piano you can play with your mouse, finger, or computer keys.
              That's it!
            </p>

            <div className="help-grid">
              <div className="help-card">
                <h3>🖱️ Play the piano</h3>
                <p>Tap any white or black key to hear a note.</p>
              </div>

              <div className="help-card">
                <h3>⌨️ Use your keyboard</h3>
                <p>
                  Top row <code>Q W E R T Y U</code> + <code>2 3 5 6 7</code>.
                  Bottom <code>Z X C V B N M</code> + <code>S D G H J K L</code>.
                </p>
              </div>

              <div className="help-card">
                <h3>🎹 Pick a sound</h3>
                <p>
                  Use the Sound menu: Piano, Electric piano, Strings, Orchestra,
                  Synths, Leads, Pads, Organs, Clavs.
                </p>
              </div>

              <div className="help-card">
                <h3>✨ Add effects</h3>
                <p>
                  Tap an effect name to turn it on/off, then use <code>+</code>{' '}
                  <code>−</code> or the slider.
                </p>
              </div>

              <div className="help-card">
                <h3>🎚️ Change octave</h3>
                <p>
                  <b>Left</b> row: <code>↑</code> <code>↓</code>. <b>Right</b> row:{' '}
                  <code>←</code> <code>→</code>.
                </p>
              </div>

              <div className="help-card">
                <h3>🌗 Light / dark</h3>
                <p>Tap the sun/moon button (top-right).</p>
              </div>
            </div>

            <p className="help-credit">developed by: <span>_rainDevs</span></p>
          </div>
        </div>
      )}

      <div className="pulse-layer" aria-hidden="true">
        {ripples.map((r) => (
          <span
            key={r.id}
            className="wave"
            style={{ '--cx': `${r.x}px`, '--cy': `${r.y}px` }}
            onAnimationEnd={() =>
              setRipples((rs) => rs.filter((x) => x.id !== r.id))
            }
          />
        ))}
      </div>

      <div className="piano-app-content">
        <header className="header">
          <h1>
              Keyboard <span className="accent">Keyboard</span>
          </h1>
          <p>Tap the piano or use your computer keyboard — no music knowledge needed</p>
        </header>

        <div className="synth simple">
          <div className="simple-top">
            <div className="simple-display">
              <span className="simple-instrument">
                {INSTRUMENT_OPTIONS.find((o) => o.value === instrument)?.label ?? instrument}
              </span>
              <span className="simple-range">
                {lowestName} – {highestName}
              </span>
            </div>

            <div className="simple-actions">
              <div className="octave-control">
                <button
                  type="button"
                  onClick={() => shiftRow('top', -1)}
                  disabled={octaveTop <= -MAX_OCTAVE_SHIFT}
                  aria-label="Left octave down"
                >
                  −
                </button>
                <span className="octave-readout">
                  Left Octave {octaveTop > 0 ? `+${octaveTop}` : octaveTop} .{' '}
                  {leftNote}
                </span>
                <button
                  type="button"
                  onClick={() => shiftRow('top', 1)}
                  disabled={octaveTop >= MAX_OCTAVE_SHIFT}
                  aria-label="Left octave up"
                >
                  +
                </button>
              </div>

              <div className="octave-control">
                <button
                  type="button"
                  onClick={() => shiftRow('bottom', -1)}
                  disabled={octaveBottom <= -MAX_OCTAVE_SHIFT}
                  aria-label="Right octave down"
                >
                  −
                </button>
                <span className="octave-readout">
                  Right Octave {octaveBottom > 0 ? `+${octaveBottom}` : octaveBottom} .{' '}
                  {rightNote}
                </span>
                <button
                  type="button"
                  onClick={() => shiftRow('bottom', 1)}
                  disabled={octaveBottom >= MAX_OCTAVE_SHIFT}
                  aria-label="Right octave up"
                >
                  +
                </button>
              </div>

              <div className="instrument-control">
                <select
                  id="instrument"
                  value={instrument}
                  onChange={(e) => {
                    const v = e.target.value
                    setInstrument(v)
                    setFx({ ...(FX_PRESETS[v] || FX_PRESETS.piano) })
                    e.target.blur()
                  }}
                >
                  {INSTRUMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="toggles">
                <button
                  type="button"
                  className={sustain ? 'active' : ''}
                  onClick={() => setSustain((v) => !v)}
                >
                  Sustain {sustain ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  className={showLabels ? 'active' : ''}
                  onClick={() => setShowLabels((v) => !v)}
                >
                  Labels
                </button>
              </div>
            </div>
          </div>

          <div className="fx-section">
            <div className="fx-header">
              <span>Sound Effects</span>
              <span className="fx-hint">Tap to turn on — drag slider or use + / − to set level 0–10</span>
            </div>
            <div className="fx-grid">
              {fxList.map(([key, label, hint]) => (
                <div className="fx-item" key={key} title={hint}>
                  <button
                    type="button"
                    className={fx[key] ? 'active' : ''}
                    onClick={() => setFx((f) => ({ ...f, [key]: !f[key] }))}
                  >
                    {label}
                  </button>
                  <div className="fx-level">
                    <button
                      type="button"
                      className="step"
                      disabled={!fx[key] || fxLevels[key] <= 0}
                      onClick={() =>
                        setFxLevels((l) => ({
                          ...l,
                          [key]: Math.max(0, Math.min(10, l[key] - 1)),
                        }))
                      }
                      aria-label={`Decrease ${label}`}
                    >
                      −
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="1"
                      value={fxLevels[key]}
                      disabled={!fx[key]}
                      onChange={(e) =>
                        setFxLevels((l) => ({ ...l, [key]: Number(e.target.value) }))
                      }
                      aria-label={`${label} level`}
                    />
                    <span className="fx-val">{fxLevels[key]}</span>
                    <button
                      type="button"
                      className="step"
                      disabled={!fx[key] || fxLevels[key] >= 10}
                      onClick={() =>
                        setFxLevels((l) => ({
                          ...l,
                          [key]: Math.max(0, Math.min(10, l[key] + 1)),
                        }))
                      }
                      aria-label={`Increase ${label}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="piano-wrap" ref={pianoWrapRef}>
            <PianoKeyboard
              notes={visibleNotes}
              pressedNotes={pressedNotes}
              showLabel={showLabels}
              onNoteOn={noteOn}
              onNoteOff={noteOff}
            />
          </div>
        </div>

        <footer className="app-footer">
          <p className="app-credit">
            developed by:{' '}
            <svg
              className="rain-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              aria-hidden="true"
            >
              <path
                d="M7 15a4 4 0 0 1 .6-7.95 5 5 0 0 1 9.55 1.2A3.5 3.5 0 0 1 16.5 15H7z"
                fill="currentColor"
              />
              <path
                d="M9 18l-1 2M12.5 18l-1 2M16 18l-1 2"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            <span>_rainDevs</span>
          </p>
        </footer>
      </div>
    </main>
  )
}
