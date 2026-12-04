import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

/** Gedrückt halten ODER antippen: Halten ≥ 450 ms stoppt beim Loslassen, ein kurzes Tippen startet bis zum nächsten Tippen. */
export const HOLD_MS = 450

export function useHoldTap(opts: { active: boolean; disabled?: boolean; onStart: () => void; onStop: () => void }) {
  const downAt = useRef<number | null>(null)
  const startedByPress = useRef(false)
  const { active, disabled, onStart, onStop } = opts

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (disabled || e.button > 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    if (active) {
      startedByPress.current = false
      onStop()
      return
    }
    downAt.current = Date.now()
    startedByPress.current = true
    onStart()
  }

  const finish = () => {
    if (startedByPress.current && downAt.current !== null && Date.now() - downAt.current >= HOLD_MS) onStop()
    startedByPress.current = false
    downAt.current = null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled || e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return
    e.preventDefault()
    if (active) onStop()
    else onStart()
  }

  return { onPointerDown, onPointerUp: finish, onPointerCancel: finish, onKeyDown }
}
