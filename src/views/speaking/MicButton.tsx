import { Loader2, Mic, Square } from 'lucide-react'
import { useHoldTap } from './useHoldTap'

/** Großer Mikro-Knopf: halten oder antippen. Während der Aufnahme pulsiert ein Ring im Takt des Pegels. */
export function MicButton({
  recording,
  busy = false,
  disabled = false,
  level = 0,
  onStart,
  onStop,
  size = 'lg',
  label,
}: {
  recording: boolean
  busy?: boolean
  disabled?: boolean
  level?: number
  onStart: () => void
  onStop: () => void
  size?: 'md' | 'lg'
  label?: string
}) {
  const handlers = useHoldTap({ active: recording, disabled: disabled || busy, onStart, onStop })
  const dim = size === 'lg' ? 'h-20 w-20' : 'h-14 w-14'
  const aria = label ?? (recording ? 'Aufnahme beenden' : 'Sprechen – halten oder antippen')
  return (
    <div className="relative grid place-items-center">
      {recording && (
        <span
          aria-hidden
          className={`absolute rounded-full bg-danger/20 transition-transform duration-100 ${dim}`}
          style={{ transform: `scale(${1.15 + Math.min(1, level) * 0.6})` }}
        />
      )}
      <button
        type="button"
        role="button"
        aria-label={aria}
        aria-pressed={recording}
        title={aria}
        disabled={disabled || busy}
        {...handlers}
        className={`ease-spring relative grid touch-none select-none place-items-center rounded-full text-white shadow-lg transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-45 ${dim} ${recording ? 'bg-danger' : 'bg-accent'}`}
      >
        {busy ? <Loader2 size={size === 'lg' ? 30 : 22} className="animate-spin" /> : recording ? <Square size={size === 'lg' ? 26 : 20} fill="currentColor" /> : <Mic size={size === 'lg' ? 32 : 24} />}
      </button>
    </div>
  )
}
