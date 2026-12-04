import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Headphones, RotateCcw, Volume2 } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import { Badge, Button, Card, PageHeader, ProgressRing, SegmentedControl } from '../../components/ui'
import { MINIMAL_PAIR_SETS } from '../../lib/hangul/curriculum'
import {
  createMinimalPairDrills,
  type MinimalPairDrill,
  type MinimalPairFilter,
} from '../../lib/hangul/drills'
import { hangulKey, recordHangulBatch } from '../../lib/hangul/progress'
import { playSound } from '../../lib/sounds'
import { speak, speakSlow, stopSpeech } from '../../lib/speech'
import { useApp } from '../../store'

const MANNER_LABELS: Record<string, string> = {
  lenis: 'locker',
  tense: 'gespannt',
  aspirated: 'behaucht',
  vowel: 'Vokal',
}

interface DrillOutcome {
  drill: MinimalPairDrill
  chosenKorean: string
  correct: boolean
}

export function MinimalPairDrillView({ onBack }: { onBack: () => void }) {
  const { settings, updateHangul } = useApp()
  const [filter, setFilter] = useState<MinimalPairFilter>('all')
  const [count, setCount] = useState<'8' | '12' | '16'>('12')

  const [drills, setDrills] = useState<MinimalPairDrill[] | null>(null)
  const [index, setIndex] = useState(0)
  const [selectedKorean, setSelectedKorean] = useState<string | null>(null)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [outcomes, setOutcomes] = useState<DrillOutcome[]>([])
  const [finished, setFinished] = useState(false)

  const current = drills?.[index] ?? null

  useEffect(() => {
    return () => stopSpeech()
  }, [])

  const startRound = useCallback(
    (nextFilter = filter, nextCount = Number(count)) => {
      const round = createMinimalPairDrills({ filter: nextFilter, count: nextCount })
      setDrills(round)
      setIndex(0)
      setSelectedKorean(null)
      setPhase('input')
      setFeedback(null)
      setOutcomes([])
      setFinished(false)
      if (round[0]) {
        speak(round[0].target.korean)
      }
    },
    [count, filter],
  )

  const handleCheck = () => {
    if (!current || !selectedKorean || phase !== 'input') return
    const correct = selectedKorean === current.target.korean
    updateHangul((h) =>
      recordHangulBatch(h, [
        { key: hangulKey('pair', current.setId), correct },
        { key: hangulKey('jamo', current.target.focusJamo), correct },
      ]),
    )
    setOutcomes((prev) => [...prev, { drill: current, chosenKorean: selectedKorean, correct }])

    if (correct) {
      playSound('success')
      setFeedback({
        tone: 'success',
        title: `Richtig gehört: ${current.target.korean} (${current.target.german})`,
        summary: current.contrastNote,
      })
    } else {
      playSound('error')
      setFeedback({
        tone: 'danger',
        title: `Gesucht war ${current.target.korean} (${current.target.german})`,
        summary: current.contrastNote,
      })
    }
    setPhase('feedback')
  }

  const handleNext = () => {
    if (!drills) return
    if (index + 1 >= drills.length) {
      playSound('complete')
      setFinished(true)
      return
    }
    const nextIdx = index + 1
    setIndex(nextIdx)
    setSelectedKorean(null)
    setPhase('input')
    setFeedback(null)
    speak(drills[nextIdx].target.korean)
  }

  // Ergebnis-Ansicht
  if (drills && finished) {
    const rightCount = outcomes.filter((o) => o.correct).length
    const pct = Math.round((rightCount / Math.max(1, outcomes.length)) * 100)
    const missed = outcomes.filter((o) => !o.correct)

    return (
      <div className="mx-auto w-full max-w-2xl pb-8">
        <Card className="flex flex-col items-center text-center">
          <ProgressRing value={pct} max={100} size={92} strokeWidth={7} tone={pct >= 75 ? 'success' : 'accent'}>
            {pct}%
          </ProgressRing>
          <h2 className="mt-4 text-xl font-bold text-label">Hör-Kontrast abgeschlossen</h2>
          <p className="mt-1 text-sm text-label-2">
            {rightCount} von {outcomes.length} Minimalpaaren sicher unterschieden.
          </p>

          {missed.length > 0 && (
            <div className="mt-5 w-full space-y-2 text-left">
              <p className="text-xs font-semibold uppercase tracking-wide text-label-2">
                Zum Nachhören ({missed.length})
              </p>
              {missed.map((m, i) => (
                <div
                  key={`${m.drill.id}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-separator bg-surface-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-label">
                      {m.drill.target.korean}{' '}
                      <span className="font-normal text-label-2">({m.drill.target.german})</span>
                    </p>
                    <p className="text-xs text-label-2">
                      Getippt: {m.chosenKorean} · {m.drill.contrastNote}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speak(m.drill.target.korean)}
                    aria-label={`${m.drill.target.korean} anhören`}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-separator bg-surface text-label hover:bg-accent-soft"
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => startRound()}>
              <RotateCcw size={16} /> Neue Runde
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                stopSpeech()
                setDrills(null)
              }}
            >
              Zur Auswahl
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  // Aktiver Drill im ExerciseShell
  if (drills && current) {
    return (
      <ExerciseShell
        progress={(index + (phase === 'feedback' ? 1 : 0)) / drills.length}
        progressLabel={`${index + 1} / ${drills.length}`}
        onClose={() => {
          stopSpeech()
          setDrills(null)
        }}
        closeLabel="Hör-Drill beenden"
        prompt="Höre genau hin und tippe die richtige Variante an"
        target={current.setTitle}
        audio={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speak(current.target.korean)}
              aria-label="Audio wiederholen"
              title="Audio wiederholen"
              className="grid h-11 w-11 place-items-center rounded-full border border-accent bg-accent-soft text-accent transition hover:brightness-95 active:scale-95"
            >
              <Volume2 size={19} />
            </button>
            <button
              type="button"
              onClick={() => speakSlow(current.target.korean)}
              aria-label="Langsam abspielen"
              title="Langsam abspielen"
              className="inline-flex h-11 items-center rounded-full border border-separator bg-surface-2 px-2.5 text-xs font-semibold text-label-2 transition hover:bg-accent-soft hover:text-label active:scale-95"
            >
              0,75×
            </button>
          </div>
        }
        phase={phase}
        onCheck={handleCheck}
        onNext={handleNext}
        checkDisabled={!selectedKorean}
        nextLabel={index + 1 >= drills.length ? 'Ergebnis' : 'Weiter'}
        dockTools={
          <button
            type="button"
            onClick={() => speak(current.target.korean)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-separator bg-surface-2 px-3 text-xs font-semibold text-label transition hover:bg-accent-soft active:scale-95"
          >
            <Volume2 size={16} /> Wiederholen
          </button>
        }
        handedness={settings.handedness}
        feedback={feedback}
      >
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
          {/* Großer Abspiel-Knopf in der Mitte */}
          <button
            type="button"
            onClick={() => speak(current.target.korean)}
            aria-label="Zielwort abspielen"
            className="flex items-center gap-3 rounded-full border border-accent/40 bg-accent-soft px-6 py-3.5 text-accent shadow-sm transition hover:brightness-95 active:scale-95"
          >
            <Headphones size={22} />
            <span className="text-sm font-semibold">Noch einmal anhören</span>
          </button>

          {/* Antwort-Karten (Antippen didaktisch erlaubt für Hör-Minimalpaare) */}
          <div
            className={`grid w-full max-w-xl gap-3 ${
              current.options.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {current.options.map((opt) => {
              const isSelected = selectedKorean === opt.korean
              const isTarget = opt.korean === current.target.korean
              const showRight = phase === 'feedback' && isTarget
              const showWrong = phase === 'feedback' && isSelected && !isTarget

              return (
                <button
                  key={opt.korean}
                  type="button"
                  disabled={phase !== 'input'}
                  onClick={() => {
                    playSound('tap')
                    setSelectedKorean(opt.korean)
                  }}
                  className={`flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-2xl border p-4 text-center transition active:scale-[0.98] ${
                    showRight
                      ? 'border-success bg-success/15 text-label ring-2 ring-success/40'
                      : showWrong
                        ? 'border-danger bg-danger/15 text-label'
                        : isSelected
                          ? 'border-accent bg-accent-soft text-label ring-2 ring-accent/40'
                          : 'border-separator bg-surface text-label hover:border-accent/40 hover:bg-surface-2'
                  }`}
                >
                  <span className="text-3xl font-bold leading-tight">{opt.korean}</span>
                  {phase === 'feedback' ? (
                    <>
                      <span className="text-xs font-medium text-label-2">{opt.german}</span>
                      {opt.manner && (
                        <Badge tone={isTarget ? 'success' : 'neutral'}>
                          {opt.focusJamo} · {MANNER_LABELS[opt.manner] ?? opt.manner}
                        </Badge>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-label-3">Fokus: {opt.focusJamo}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </ExerciseShell>
    )
  }

  // Start-/Konfigurationsseite
  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="Hör-Kontrast-Drills"
        subtitle="Minimalpaare sicher unterscheiden: locker · gespannt · behaucht & verwechselbare Vokale"
        right={
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={16} /> Übersicht
          </Button>
        }
      />

      <Card className="mb-4 space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-2">Fokus</p>
          <SegmentedControl<MinimalPairFilter>
            label="Minimalpaar-Filter"
            value={filter}
            onChange={setFilter}
            fullWidth
            options={[
              { value: 'all', label: 'Alle Paare' },
              { value: 'consonant', label: 'Konsonanten' },
              { value: 'vowel', label: 'Vokale' },
            ]}
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-2">Rundenlänge</p>
          <SegmentedControl<'8' | '12' | '16'>
            label="Anzahl Aufgaben"
            value={count}
            onChange={setCount}
            fullWidth
            options={[
              { value: '8', label: '8 Aufgaben' },
              { value: '12', label: '12 Aufgaben' },
              { value: '16', label: '16 Aufgaben' },
            ]}
          />
        </div>

        <Button variant="primary" size="lg" fullWidth onClick={() => startRound()}>
          <Headphones size={18} /> Hör-Drill starten
        </Button>
      </Card>

      {/* Vorschau der enthaltenen Minimalpaar-Sets mit direktem Anhören */}
      <Card>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-label-2">
          Alle Minimalpaar-Sets zum Vorhören
        </h2>
        <div className="space-y-3">
          {MINIMAL_PAIR_SETS.filter((s) => filter === 'all' || s.kind === filter).map((set) => (
            <div key={set.id} className="rounded-2xl border border-separator bg-surface-2 p-3.5">
              <p className="text-sm font-bold text-label">{set.title}</p>
              <p className="mt-0.5 text-xs text-label-2">{set.contrastNote}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {set.items.map((it) => (
                  <button
                    key={it.korean}
                    type="button"
                    onClick={() => speak(it.korean)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-separator bg-surface px-3 py-1.5 text-sm font-semibold text-label transition hover:border-accent/50 hover:bg-accent-soft active:scale-95"
                  >
                    <Volume2 size={14} className="text-accent" />
                    <span>{it.korean}</span>
                    <span className="text-xs font-normal text-label-2">({it.german})</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
