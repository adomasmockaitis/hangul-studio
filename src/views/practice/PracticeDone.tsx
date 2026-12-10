import { useEffect } from 'react'
import { ArrowLeft, Check, Flame, Repeat, Volume2, X } from 'lucide-react'
import { Button, Card, ProgressRing } from '../../components/ui'
import { playSound } from '../../lib/sounds'
import { speak } from '../../lib/speech'

export interface PracticeDoneItem {
  id: string
  korean: string
  german: string
  correct: boolean
  note?: string
}

export interface PracticeDoneProps {
  title?: string
  subtitle?: string
  correctCount: number
  totalCount: number
  streakDays: number
  items: PracticeDoneItem[]
  onRetryWrong?: () => void
  onRepeat?: () => void
  onExit: () => void
  repeatLabel?: string
}

/**
 * Einheitliche Abschluss-Karte für Lernmodus, Quiz, Diktat und Verwechslungs-Paare.
 */
export function PracticeDone({
  title = 'Runde abgeschlossen!',
  subtitle,
  correctCount,
  totalCount,
  streakDays,
  items,
  onRetryWrong,
  onRepeat,
  onExit,
  repeatLabel = 'Nochmal',
}: PracticeDoneProps) {
  useEffect(() => {
    playSound('complete')
  }, [])

  const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100
  const tone = pct >= 80 ? 'success' : pct >= 50 ? 'warning' : 'danger'
  const wrongCount = items.filter((it) => !it.correct).length

  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto bg-page px-4 pb-8 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="text-center">
          <div className="flex flex-col items-center">
            <ProgressRing value={pct} max={100} size={112} strokeWidth={10} tone={tone} label="Erfolgsquote">
              <span className="text-2xl font-bold text-label">{pct}%</span>
            </ProgressRing>
            <h1 className="mt-4 text-2xl font-bold text-label">{title}</h1>
            <p className="mt-1 text-sm text-label-2">
              {subtitle ?? `${correctCount} von ${totalCount} richtig`}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-semibold text-warning">
              <Flame size={14} />
              <span>
                Tages-Streak: {streakDays} {streakDays === 1 ? 'Tag' : 'Tage'}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {wrongCount > 0 && onRetryWrong && (
              <Button variant="primary" onClick={onRetryWrong}>
                <Repeat size={16} />
                <span>Falsche nochmal ({wrongCount})</span>
              </Button>
            )}
            {onRepeat && (
              <Button variant={wrongCount > 0 && onRetryWrong ? 'secondary' : 'primary'} onClick={onRepeat}>
                <Repeat size={16} />
                <span>{repeatLabel}</span>
              </Button>
            )}
            <Button variant="secondary" onClick={onExit}>
              <ArrowLeft size={16} />
              <span>Zurück</span>
            </Button>
          </div>
        </Card>

        {items.length > 0 && (
          <Card padded={false} className="divide-y divide-separator overflow-hidden">
            {items.map((it, idx) => (
              <div key={`${it.id}-${idx}`} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-white ${
                    it.correct ? 'bg-success' : 'bg-danger'
                  }`}
                  aria-hidden
                >
                  {it.correct ? <Check size={16} /> : <X size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-ko text-lg font-bold text-label">{it.korean}</span>
                    <span className="text-sm text-label-2">{it.german}</span>
                  </div>
                  {it.note && <p className="text-xs text-label-3">{it.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => speak(it.korean)}
                  aria-label={`${it.korean} anhören`}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-separator bg-surface-2 text-label-2 transition hover:bg-accent-soft hover:text-label"
                >
                  <Volume2 size={17} />
                </button>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  )
}
