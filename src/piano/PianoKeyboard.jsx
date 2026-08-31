import { useCallback, useEffect, useRef } from 'react'

function KeyLabels({ note, showLabel }) {
  if (!showLabel) return null
  const nameWithoutOctave = note.name.replace(/-?\d+$/, '')
  return (
    <span className="key-label">
      {note.key && <span className="key-binding">{note.key.toUpperCase()}</span>}
      <span className={`note-name${note.key ? '' : ' muted'}`}>{nameWithoutOctave}</span>
    </span>
  )
}

function WhiteKey({ note, isPressed, showLabel, onDown, onEnter, onUp }) {
  return (
    <button
      type="button"
      data-midi={note.midi}
      className={`piano-key white${isPressed ? ' pressed' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        onDown(note.midi)
      }}
      onPointerEnter={(e) => {
        if (e.buttons > 0) onEnter(note.midi)
      }}
      onPointerUp={() => onUp(note.midi)}
      onPointerLeave={(e) => {
        if (e.buttons > 0) onUp(note.midi)
      }}
    >
      <KeyLabels note={note} showLabel={showLabel} />
    </button>
  )
}

function BlackKey({ note, isPressed, showLabel, onDown, onEnter, onUp }) {
  return (
    <button
      type="button"
      data-midi={note.midi}
      className={`piano-key black${isPressed ? ' pressed' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        onDown(note.midi)
      }}
      onPointerEnter={(e) => {
        if (e.buttons > 0) onEnter(note.midi)
      }}
      onPointerUp={() => onUp(note.midi)}
      onPointerLeave={(e) => {
        if (e.buttons > 0) onUp(note.midi)
      }}
    >
      <KeyLabels note={note} showLabel={showLabel} />
    </button>
  )
}

/**
 * Renders the keyboard. White keys flow in a flex row; black keys are
 * absolutely positioned relative to the row using white-key offsets.
 */
export function PianoKeyboard({ notes, pressedNotes, showLabel, onNoteOn, onNoteOff }) {
  // Track which midi the pointer last engaged so drags retrigger correctly.
  const lastPointerNote = useRef(null)

  const press = useCallback(
    (midi) => {
      if (lastPointerNote.current !== null && lastPointerNote.current !== midi) {
        onNoteOff(lastPointerNote.current)
      }
      lastPointerNote.current = midi
      onNoteOn(midi)
    },
    [onNoteOn, onNoteOff],
  )

  const release = useCallback(
    (midi) => {
      if (lastPointerNote.current === midi) lastPointerNote.current = null
      onNoteOff(midi)
    },
    [onNoteOff],
  )

  const isPressed = useCallback(
    (midi) => pressedNotes.has(midi),
    [pressedNotes],
  )

  // Safety net: the browser may cancel the pointer mid-press (long press that
  // opens a context menu, loss of pointer capture, etc.) and our per-key
  // pointerup never fires, leaving the note stuck. Catch any pointer release
  // at the window level and release whatever note is currently held.
  useEffect(() => {
    const releaseHeld = () => {
      if (lastPointerNote.current !== null) {
        release(lastPointerNote.current)
      }
    }
    window.addEventListener('pointerup', releaseHeld)
    window.addEventListener('pointercancel', releaseHeld)
    return () => {
      window.removeEventListener('pointerup', releaseHeld)
      window.removeEventListener('pointercancel', releaseHeld)
    }
  }, [release])

  // Position black keys relative to white key index: a black key sits at the
  // boundary between the white key below it and the next one.
  const whiteIndex = new Map()
  let w = 0
  for (const note of notes) {
    if (!note.isBlack) whiteIndex.set(note.midi, w++)
  }

  const whites = notes.filter((n) => !n.isBlack)
  const blacks = notes.filter((n) => n.isBlack)

  const handlers = { onDown: press, onEnter: press, onUp: release }

  return (
    <div className="piano-scroll">
      <div
        className="piano"
        onPointerUp={() => {
          if (lastPointerNote.current !== null) {
            release(lastPointerNote.current)
          }
        }}
      >
        {whites.map((note) => (
          <WhiteKey
            key={note.midi}
            note={note}
            isPressed={isPressed(note.midi)}
            showLabel={showLabel}
            onDown={handlers.onDown}
            onEnter={handlers.onEnter}
            onUp={handlers.onUp}
          />
        ))}
        {blacks.map((note) => {
          const leftWhite = whiteIndex.get(note.midi - 1)
          return (
            <div
              key={note.midi}
              className="black-slot"
              style={{
                left: `${(leftWhite + 1) * (100 / whites.length)}%`,
                width: `${(100 / whites.length) * 0.62}%`,
                transform: 'translateX(-50%)',
              }}
            >
              <BlackKey
                note={note}
                isPressed={isPressed(note.midi)}
                showLabel={showLabel}
                onDown={handlers.onDown}
                onEnter={handlers.onEnter}
                onUp={handlers.onUp}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
