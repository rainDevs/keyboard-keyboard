import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioEngine } from "./piano/AudioEngine";
import {
  buildNotes,
  KEYBOARD_BASE_MIDI,
  KEYBOARD_MAP,
  midiToNoteName,
  midiToFrequency,
} from "./piano/notes";
import { PianoKeyboard } from "./piano/PianoKeyboard";
import { useKeyboardInput } from "./piano/useKeyboardInput";
import { FX_PRESETS } from "./piano/AudioEngine";
import { Knob } from "./piano/Knob";

const INSTRUMENT_OPTIONS = [
  { value: "grandPiano", label: "Grand Piano" },
  { value: "acousticPiano", label: "Acoustic Piano" },
  { value: "clavinet", label: "Clavinet" },
  { value: "electricPiano", label: "Electric Piano" },
  { value: "organ", label: "Organ" },
  { value: "strings", label: "Strings" },
  { value: "brass", label: "Brass/Trumpet" },
  { value: "guitar", label: "Guitar" },
  { value: "bass", label: "Bass" },
  { value: "synth", label: "Synth" },
];

// Backwards compat for previously persisted values
const INSTRUMENT_ALIAS = {
  piano: "grandPiano",
  string: "strings",
  strings: "strings",
  epiano: "electricPiano",
  electricPiano: "electricPiano",
  orchestra: "strings",
  leads: "synth",
  pads: "synth",
  clavinet: "clavinet",
  organ: "organ",
  brass: "brass",
  guitar: "guitar",
  bass: "bass",
  synth: "synth",
  grandPiano: "grandPiano",
  acousticPiano: "acousticPiano",
};
import "./App.css";

const LOWEST_MIDI = 36; // C2
const HIGHEST_MIDI = 60; // C4
const MAX_OCTAVE_SHIFT = 3;
const LS_KEYS = {
  theme: "kk:theme",
  octaveTop: "kk:octaveTop",
  octaveBottom: "kk:octaveBottom",
  instrument: "kk:instrument",
  showLabels: "kk:showLabels",
};

function loadLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const allNotes = useMemo(() => buildNotes(LOWEST_MIDI, HIGHEST_MIDI), []);
  const engine = useMemo(() => new AudioEngine(), []);

  const [octaveTop, setOctaveTop] = useState(() =>
    loadLS(LS_KEYS.octaveTop, 0),
  );
  const [octaveBottom, setOctaveBottom] = useState(() =>
    loadLS(LS_KEYS.octaveBottom, 0),
  );
  const [sustain, setSustain] = useState(false);
  const [showLabels, setShowLabels] = useState(() =>
    loadLS(LS_KEYS.showLabels, true),
  );
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(LS_KEYS.theme) ?? "dark";
    } catch {
      return "dark";
    }
  });
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-light", theme === "light");
    try {
      localStorage.setItem(LS_KEYS.theme, theme);
    } catch {}
  }, [theme]);
  const [instrument, setInstrument] = useState(() => {
    try {
      const v = localStorage.getItem(LS_KEYS.instrument);
      const mapped = v ? INSTRUMENT_ALIAS[v] : null;
      if (mapped && INSTRUMENT_OPTIONS.some((o) => o.value === mapped))
        return mapped;
      if (v && INSTRUMENT_OPTIONS.some((o) => o.value === v)) return v;
      return "grandPiano";
    } catch {
      return "grandPiano";
    }
  });
  const [fx, setFx] = useState(() => {
    try {
      const v = localStorage.getItem(LS_KEYS.instrument);
      const mapped = v ? INSTRUMENT_ALIAS[v] || v : null;
      if (mapped && FX_PRESETS[mapped]) return { ...FX_PRESETS[mapped] };
      if (v && FX_PRESETS[v]) return { ...FX_PRESETS[v] };
    } catch {}
    return { ...FX_PRESETS.grandPiano };
  });
  const [fxLevels, setFxLevels] = useState({
    reverb: 6,
    delay: 4,
    chorus: 5,
    phaser: 6,
    flanger: 5,
    compression: 5,
    distortion: 4,
  });
  const [eqLevels, setEqLevels] = useState({
    low: 5.5,
    mid: 5.5,
    high: 5.5,
  });
  const [pressedNotes, setPressedNotes] = useState(() => new Set());
  const [ripples, setRipples] = useState([]);
  const pianoWrapRef = useRef(null);
  const rippleId = useRef(0);

  useEffect(() => {
    engine.setInstrument(instrument);
    try {
      localStorage.setItem(LS_KEYS.instrument, instrument);
    } catch {}
  }, [engine, instrument]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.octaveTop, JSON.stringify(octaveTop));
    } catch {}
  }, [octaveTop]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.octaveBottom, JSON.stringify(octaveBottom));
    } catch {}
  }, [octaveBottom]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.showLabels, JSON.stringify(showLabels));
    } catch {}
  }, [showLabels]);

  useEffect(() => {
    const scaled = Object.fromEntries(
      Object.entries(fxLevels).map(([k, v]) => [k, v / 10]),
    );
    engine.applyFx(fx, scaled);
  }, [engine, fx, fxLevels]);

  useEffect(() => {
    engine.applyEq(eqLevels);
  }, [engine, eqLevels]);

  const { keyByMidi, rowByMidi } = useMemo(() => {
    const kb = new Map();
    const rb = new Map();
    for (const { key, offset, row } of KEYBOARD_MAP) {
      const midi = KEYBOARD_BASE_MIDI + offset;
      kb.set(midi, key);
      rb.set(midi, row);
    }
    return { keyByMidi: kb, rowByMidi: rb };
  }, []);

  const rowOffset = useCallback(
    (midi) => {
      const row = rowByMidi.get(midi);
      return (row === "bottom" ? octaveBottom : octaveTop) * 12;
    },
    [rowByMidi, octaveTop, octaveBottom],
  );

  const visibleNotes = useMemo(() => {
    return allNotes.map((note) => {
      const offset =
        (rowByMidi.get(note.midi) === "bottom" ? octaveBottom : octaveTop) * 12;
      return {
        ...note,
        key: keyByMidi.get(note.midi) ?? null,
        name: midiToNoteName(note.midi + offset),
      };
    });
  }, [allNotes, octaveTop, octaveBottom, keyByMidi, rowByMidi]);

  const shiftRow = useCallback(
    (row, delta) => {
      engine.releaseAll();
      setPressedNotes(new Set());
      const setter = row === "bottom" ? setOctaveBottom : setOctaveTop;
      setter((s) =>
        Math.min(MAX_OCTAVE_SHIFT, Math.max(-MAX_OCTAVE_SHIFT, s + delta)),
      );
    },
    [engine],
  );

  const noteOn = useCallback(
    (midi) => {
      const effectiveMidi = midi + rowOffset(midi);
      const frequency = midiToFrequency(effectiveMidi);
      engine.noteOn(effectiveMidi, frequency, sustain);
      if (pianoWrapRef.current) {
        const rect = pianoWrapRef.current.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        setRipples((rs) => [...rs, { id: (rippleId.current += 1), x, y }]);
      }
      setPressedNotes((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
    },
    [engine, rowOffset, sustain],
  );

  const noteOff = useCallback(
    (midi) => {
      engine.noteOff(midi + rowOffset(midi));
      setPressedNotes((prev) => {
        if (!prev.has(midi)) return prev;
        const next = new Set(prev);
        next.delete(midi);
        return next;
      });
    },
    [engine, rowOffset],
  );

  const keyToMidi = useMemo(() => {
    const map = new Map();
    for (const note of visibleNotes) {
      if (note.key && !map.has(note.key)) map.set(note.key, note.midi);
    }
    return map;
  }, [visibleNotes]);

  useKeyboardInput(keyToMidi, noteOn, noteOff, shiftRow);

  useEffect(() => {
    const handleSpace = (event) => {
      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        setSustain((v) => !v);
      }
    };
    window.addEventListener("keydown", handleSpace);
    return () => window.removeEventListener("keydown", handleSpace);
  }, []);

  useEffect(() => {
    if (!sustain) engine.releaseAll();
  }, [sustain, engine]);

  useEffect(() => {
    if (!helpOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setHelpOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen]);

  useEffect(() => {
    const releaseAll = () => {
      engine.releaseAll();
      setPressedNotes(new Set());
    };
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [engine]);

  const lowestName = midiToNoteName(LOWEST_MIDI + octaveTop * 12);
  const highestName = midiToNoteName(HIGHEST_MIDI + octaveBottom * 12);
  const leftNote = lowestName;
  const rightNote = midiToNoteName(KEYBOARD_BASE_MIDI + 12 + octaveBottom * 12);

  const fxList = [
    ["reverb", "Reverb", "Adds room depth"],
    ["delay", "Delay", "Repeats the sound"],
    ["chorus", "Chorus", "Widens the sound"],
    ["phaser", "Phaser", "Sweeping movement"],
    ["flanger", "Flanger", "Jet-like sweep"],
    ["compression", "Compression", "Evens dynamics"],
    ["distortion", "Distortion", "Adds grit"],
  ];

  const eqList = [
    ["high", "High", "3.2kHz high shelf (±12dB)"],
    ["mid", "Mid", "1kHz peaking (±12dB)"],
    ["low", "Low", "320Hz low shelf (±12dB)"],
  ];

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
          onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          aria-label="Toggle light and dark mode"
          title={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
        >
          {theme === "dark" ? "☀" : "☾"}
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
                <h3>🎹 Pick a sound</h3>
                <p>
                  Use the Sound menu: Grand Piano, Acoustic Piano, Clavinet,
                  Electric Piano, Organ, Strings, Brass/Trumpet, Guitar, Bass,
                  Synth.
                </p>
              </div>

              <div className="help-card">
                <h3>✨ Add effects</h3>
                <p>
                  Tap an effect name to turn it on/off, then twist the knob to
                  set level 1–10 in 0.5 steps (or drag / scroll / arrow keys).
                  Same for EQ (High/Mid/Low).
                </p>
              </div>

              <div className="help-card">
                <h3>🎚️ Change octave</h3>
                <p>
                  <b>Left</b> row: <code>↑</code> <code>↓</code>. <b>Right</b>{" "}
                  row: <code>←</code> <code>→</code>.
                </p>
              </div>

              <div className="help-card">
                <h3>🌗 Light / dark</h3>
                <p>Tap the sun/moon button (top-right).</p>
              </div>

              <div className="help-card" style={{ gridColumn: "1 / -1" }}>
                <h3>🎼 Keyboard Keys = Piano Note</h3>
                <p>
                  <b>Base at C2 (octave 0)</b> — octave shifts add ±12 semitones.
                </p>
                <div className="help-keys-tables">
                  <div>
                    <div className="help-keys-title">Top row — Left hand (C2–B2)</div>
                    <table className="help-keys-table">
                      <thead>
                        <tr>
                          <th>Key</th>
                          <th>Note</th>
                          <th>Key</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td><code>Q</code></td><td>C</td><td><code>2</code></td><td>C#</td>
                        </tr>
                        <tr>
                          <td><code>W</code></td><td>D</td><td><code>3</code></td><td>D#</td>
                        </tr>
                        <tr>
                          <td><code>E</code></td><td>E</td><td><code>R</code></td><td>F</td>
                        </tr>
                        <tr>
                          <td><code>5</code></td><td>F#</td><td><code>T</code></td><td>G</td>
                        </tr>
                        <tr>
                          <td><code>6</code></td><td>G#</td><td><code>Y</code></td><td>A</td>
                        </tr>
                        <tr>
                          <td><code>7</code></td><td>A#</td><td><code>U</code></td><td>B</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div>
                    <div className="help-keys-title">Bottom row — Right hand (C3–C4)</div>
                    <table className="help-keys-table">
                      <thead>
                        <tr>
                          <th>Key</th>
                          <th>Note</th>
                          <th>Key</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td><code>C</code></td><td>C</td><td><code>F</code></td><td>C#</td>
                        </tr>
                        <tr>
                          <td><code>V</code></td><td>D</td><td><code>G</code></td><td>D#</td>
                        </tr>
                        <tr>
                          <td><code>B</code></td><td>E</td><td><code>N</code></td><td>F</td>
                        </tr>
                        <tr>
                          <td><code>J</code></td><td>F#</td><td><code>M</code></td><td>G</td>
                        </tr>
                        <tr>
                          <td><code>K</code></td><td>G#</td><td><code>,</code></td><td>A</td>
                        </tr>
                        <tr>
                          <td><code>L</code></td><td>A#</td><td><code>.</code></td><td>B</td>
                        </tr>
                        <tr>
                          <td><code>/</code></td><td>C</td><td></td><td></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <p className="help-credit">
              developed by: <span>_rainDevs</span>
            </p>
          </div>
        </div>
      )}

      <div className="pulse-layer" aria-hidden="true">
        {ripples.map((r) => (
          <span
            key={r.id}
            className="wave"
            style={{ "--cx": `${r.x}px`, "--cy": `${r.y}px` }}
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
          <p>Tap the piano or use your computer keyboard</p>
        </header>

        <div className="synth simple">
          <div className="simple-top">
            <div className="simple-display">
              <span className="simple-instrument">
                {INSTRUMENT_OPTIONS.find((o) => o.value === instrument)
                  ?.label ?? instrument}
              </span>
              <span className="simple-range">
                {lowestName} – {highestName}
              </span>
            </div>

            <div className="simple-actions">
              <div className="octave-control">
                <button
                  type="button"
                  onClick={() => shiftRow("top", -1)}
                  disabled={octaveTop <= -MAX_OCTAVE_SHIFT}
                  aria-label="Left octave down"
                >
                  −
                </button>
                <span className="octave-readout">
                  Left Octave {octaveTop > 0 ? `+${octaveTop}` : octaveTop} .{" "}
                  {leftNote}
                </span>
                <button
                  type="button"
                  onClick={() => shiftRow("top", 1)}
                  disabled={octaveTop >= MAX_OCTAVE_SHIFT}
                  aria-label="Left octave up"
                >
                  +
                </button>
              </div>

              <div className="octave-control">
                <button
                  type="button"
                  onClick={() => shiftRow("bottom", -1)}
                  disabled={octaveBottom <= -MAX_OCTAVE_SHIFT}
                  aria-label="Right octave down"
                >
                  −
                </button>
                <span className="octave-readout">
                  Right Octave{" "}
                  {octaveBottom > 0 ? `+${octaveBottom}` : octaveBottom} .{" "}
                  {rightNote}
                </span>
                <button
                  type="button"
                  onClick={() => shiftRow("bottom", 1)}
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
                    const v = e.target.value;
                    setInstrument(v);
                    setFx({ ...(FX_PRESETS[v] || FX_PRESETS.grandPiano) });
                    e.target.blur();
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
                  className={sustain ? "active" : ""}
                  onClick={() => setSustain((v) => !v)}
                >
                  Sustain {sustain ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  className={showLabels ? "active" : ""}
                  onClick={() => setShowLabels((v) => !v)}
                >
                  Labels
                </button>
              </div>
            </div>
          </div>

          <div className="synth-body">
            <div className="synth-left">
              <div className="fx-section">
              <div className="fx-header">
                <span>Sound Effects</span>
                <span className="fx-hint">
                  Tap to turn on — twist knob or use +/− to set level 1–10
                  in 0.5 steps (10%–100%)
                </span>
              </div>
                <div className="fx-grid">
                  {fxList.map(([key, label, hint]) => (
                    <div className="fx-item" key={key} title={hint}>
                      <button
                        type="button"
                        className={fx[key] ? "active" : ""}
                        onClick={() => setFx((f) => ({ ...f, [key]: !f[key] }))}
                      >
                        {label}
                      </button>
                      <div className="fx-level">
                        <button
                          type="button"
                          className="step"
                          disabled={!fx[key] || fxLevels[key] <= 1}
                          onClick={() =>
                            setFxLevels((l) => ({
                              ...l,
                              [key]: Math.max(1, Math.min(10, Number((l[key] - 0.5).toFixed(1)))),
                            }))
                          }
                          aria-label={`Decrease ${label}`}
                        >
                          −
                        </button>
                        <Knob
                          value={fxLevels[key]}
                          step={0.5}
                          disabled={!fx[key]}
                          onChange={(v) => setFxLevels((l) => ({ ...l, [key]: v }))}
                          label={`${label} level`}
                        />
                        <button
                          type="button"
                          className="step"
                          disabled={!fx[key] || fxLevels[key] >= 10}
                          onClick={() =>
                            setFxLevels((l) => ({
                              ...l,
                              [key]: Math.max(1, Math.min(10, Number((l[key] + 0.5).toFixed(1)))),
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

              <div className="synth-main">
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
            </div>

            <aside className="eq-panel" aria-label="Equalizer">
              <div className="eq-header">
                <span>EQ</span>
                <span className="eq-hint">High · Mid · Low</span>
              </div>
              <div className="eq-grid">
                {eqList.map(([key, label, hint]) => (
                  <div className="eq-item" key={key} title={hint}>
                    <span className="eq-label">{label}</span>
                    <div className="eq-knob">
                      <button
                        type="button"
                        className="step"
                        disabled={eqLevels[key] <= 1}
                        onClick={() =>
                          setEqLevels((l) => ({
                            ...l,
                            [key]: Math.max(1, Math.min(10, Number((l[key] - 0.5).toFixed(1)))),
                          }))
                        }
                        aria-label={`Decrease ${label} EQ`}
                      >
                        −
                      </button>
                      <Knob
                        value={eqLevels[key]}
                        step={0.5}
                        onChange={(v) => setEqLevels((l) => ({ ...l, [key]: v }))}
                        label={`${label} EQ`}
                      />
                      <button
                        type="button"
                        className="step"
                        disabled={eqLevels[key] >= 10}
                        onClick={() =>
                          setEqLevels((l) => ({
                            ...l,
                            [key]: Math.max(1, Math.min(10, Number((l[key] + 0.5).toFixed(1)))),
                          }))
                        }
                        aria-label={`Increase ${label} EQ`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>

        <footer className="app-footer">
          <p className="app-credit">
            developed by:{" "}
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
  );
}
