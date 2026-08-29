import { useEffect } from 'react'

/**
 * Maps physical keyboard keys to notes. Arrow keys shift the octave per row:
 * up/down shift the LEFT (top) row, left/right shift the RIGHT (bottom) row.
 * @param {Map<string, number>} keyToMidi keyboard key -> midi note
 * @param {(midi: number) => void} onPress
 * @param {(midi: number) => void} onRelease
 * @param {(row: 'top'|'bottom', delta: number) => void} onOctaveShift
 */
export function useKeyboardInput(keyToMidi, onPress, onRelease, onOctaveShift) {
  useEffect(() => {
    const pressedKeys = new Set()

    const handleKeyDown = (event) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'arrowup') {
        onOctaveShift('top', 1)
      } else if (key === 'arrowdown') {
        onOctaveShift('top', -1)
      } else if (key === 'arrowleft') {
        onOctaveShift('bottom', -1)
      } else if (key === 'arrowright') {
        onOctaveShift('bottom', 1)
      } else {
        const midi = keyToMidi.get(key)
        if (midi !== undefined && !pressedKeys.has(key)) {
          pressedKeys.add(key)
          onPress(midi)
        }
      }
    }

    const handleKeyUp = (event) => {
      const key = event.key.toLowerCase()
      const midi = keyToMidi.get(key)
      if (midi !== undefined && pressedKeys.delete(key)) {
        onRelease(midi)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [keyToMidi, onPress, onRelease, onOctaveShift])
}
