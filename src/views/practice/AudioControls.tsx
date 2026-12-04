import { Snail, Volume2 } from 'lucide-react'
import { speak, speakSlow } from '../../lib/speech'

export interface AudioControlsProps {
  text: string
  /** Zeigt zusätzlich den 0,75×-Langsam-Button */
  slow?: boolean
  /** Kompakte Darstellung für den ExerciseShell-Header */
  compact?: boolean
  className?: string
}

/**
 * Vorlese-Buttons (Normal & Langsam) mit mindestens 44 × 44 px Tippfläche.
 */
export function AudioControls({ text, slow = true, compact = false, className = '' }: AudioControlsProps) {
  const clean = text.trim()
  if (!clean) return null

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => speak(clean)}
        aria-label={`„${clean}“ anhören`}
        title="Anhören"
        className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-separator bg-surface-2 font-medium text-label transition hover:bg-accent-soft active:scale-95 ${
          compact ? 'px-3 text-xs' : 'px-4 text-sm'
        }`}
      >
        <Volume2 size={17} />
        <span>{compact ? 'Hören' : 'Anhören'}</span>
      </button>
      {slow && (
        <button
          type="button"
          onClick={() => speakSlow(clean)}
          aria-label={`„${clean}“ langsam anhören`}
          title="Langsam anhören"
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-separator bg-surface-2 px-3 text-xs font-medium text-label-2 transition hover:bg-accent-soft hover:text-label active:scale-95"
        >
          <Snail size={16} />
          <span className="hidden sm:inline">Langsam</span>
        </button>
      )}
    </div>
  )
}
