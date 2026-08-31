import { useCallback, useRef } from 'react'

/**
 * Physical-style rotary knob for FX levels (1–10).
 * Drag vertically, scroll wheel, or arrow keys. 270° sweep (-135° to +135°).
 */
export function Knob({ value, min = 1, max = 10, step = 0.5, disabled = false, onChange, label }) {
  const startRef = useRef(null)

  const clamp = useCallback(
    (v) => {
      const c = Math.min(max, Math.max(min, v))
      const steps = Math.round((c - min) / step)
      const rounded = min + steps * step
      return Number(rounded.toFixed(1))
    },
    [min, max, step],
  )

  const handlePointerDown = useCallback(
    (e) => {
      if (disabled) return
      e.preventDefault()
      const target = e.currentTarget
      target.setPointerCapture?.(e.pointerId)
      startRef.current = { y: e.clientY, value, last: value }
      const handleMove = (ev) => {
        if (!startRef.current) return
        const dy = startRef.current.y - ev.clientY
        // ~14px per step -> full range ~126px
        const delta = dy * 0.07
        const next = clamp(startRef.current.value + delta)
        if (next !== startRef.current.last) {
          startRef.current.last = next
          onChange(next)
        }
      }
      const handleUp = () => {
        startRef.current = null
        target.releasePointerCapture?.(e.pointerId)
        window.removeEventListener('pointermove', handleMove)
        window.removeEventListener('pointerup', handleUp)
        window.removeEventListener('pointercancel', handleUp)
      }
      window.addEventListener('pointermove', handleMove)
      window.addEventListener('pointerup', handleUp)
      window.addEventListener('pointercancel', handleUp)
    },
    [value, clamp, disabled, onChange],
  )

  const handleWheel = useCallback(
    (e) => {
      if (disabled) return
      e.preventDefault()
      const dir = e.deltaY < 0 ? 1 : -1
      onChange(clamp(value + dir * step))
    },
    [value, clamp, disabled, onChange, step],
  )

  const handleKeyDown = useCallback(
    (e) => {
      if (disabled) return
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault()
        onChange(clamp(value + step))
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault()
        onChange(clamp(value - step))
      } else if (e.key === 'Home') {
        e.preventDefault()
        onChange(min)
      } else if (e.key === 'End') {
        e.preventDefault()
        onChange(max)
      }
    },
    [value, clamp, disabled, onChange, step, min, max],
  )

  const pct = (value - min) / (max - min || 1)
  const angle = pct * 270 - 135 // -135 .. +135

  return (
    <div className={`fx-knob${disabled ? ' disabled' : ''}`}>
      <div
        className="fx-knob-dial"
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        style={{ '--angle': `${angle}deg` }}
        title={disabled ? `${label} (off)` : `${label}: ${value}`}
      >
        <span className="fx-knob-indicator" />
        <span className="fx-knob-cap" />
      </div>
      <span className="fx-knob-value" aria-hidden="true">
        {value}
      </span>
    </div>
  )
}
