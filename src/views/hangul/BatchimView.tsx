import { useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, RotateCcw, Volume2 } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import { Badge, Button, Card, PageHeader, ProgressRing, SegmentedControl } from '../../components/ui'
import { COMPOUND_BATCHIM, REAL_BATCHIM_SOUNDS } from '../../lib/hangul/curriculum'
import {
  LEVEL_LABELS,
  getItemProgress,
  hangulKey,
  markHangulSeen,
  recordHangulAttempt,
} from '../../lib/hangul/progress'
import { pickMixedWithoutRepeat } from '../../lib/hangul/drills'
import { playSound } from '../../lib/sounds'
import { speak, speakSlow, stopSpeech } from '../../lib/speech'
import { useApp } from '../../store'

type BatchimTab = 'real7' | 'compound11'

interface BatchimQuizItem {
  id: string
  word: string
  pronunciation: string
  german: string
  expectedSoundLabel: string // e.g. '[ㄱ]'
  progressKey: string
  explanation: string
}

const CODA_OPTIONS = REAL_BATCHIM_SOUNDS.map((r) => ({
  sound: r.sound,
  label: r.hangulLabel,
  roman: r.sound,
}))

function buildBatchimQuiz(count = 10): BatchimQuizItem[] {
  const pool: BatchimQuizItem[] = [
    ...REAL_BATCHIM_SOUNDS.flatMap((r) =>
      r.examples.map((ex) => ({
        id: `real-${r.sound}-${ex.korean}`,
        word: ex.korean,
        pronunciation: ex.pronunciation,
        german: ex.german,
        expectedSoundLabel: r.hangulLabel,
        progressKey: hangulKey('batchim', r.sound),
        explanation: `${ex.korean} → [${ex.pronunciation}]: Endlaut gehört zur Gruppe ${r.hangulLabel} (${r.letters.join(', ')}).`,
      })),
    ),
    ...COMPOUND_BATCHIM.map((c) => ({
      id: `comp-${c.jamo}`,
      word: c.example.korean,
      pronunciation: c.example.pronunciation,
      german: c.example.german,
      expectedSoundLabel: `[${c.codaSound}]`,
      progressKey: hangulKey('batchim', c.jamo),
      explanation: `${c.jamo} (${c.components[0]}+${c.components[1]}) in ${c.example.korean} → [${c.example.pronunciation}]: ${c.soundDe}`,
    })),
  ]

  return pickMixedWithoutRepeat(
    pool,
    count,
    (it) => it.word,
    (it) => it.expectedSoundLabel,
  )
}

export function BatchimView({ onBack }: { onBack: () => void }) {
  const { hangul, settings, updateHangul } = useApp()
  const [tab, setTab] = useState<BatchimTab>('real7')
  const [quizItems, setQuizItems] = useState<BatchimQuizItem[] | null>(null)
  const [index, setIndex] = useState(0)
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)

  const current = quizItems?.[index] ?? null

  const startQuiz = () => {
    const items = buildBatchimQuiz(10)
    setQuizItems(items)
    setIndex(0)
    setSelectedLabel(null)
    setPhase('input')
    setFeedback(null)
    setScore(0)
    setFinished(false)
    if (items[0]) speak(items[0].word)
  }

  const exitQuiz = () => {
    stopSpeech()
    setQuizItems(null)
  }

  const handleCheck = () => {
    if (!current || !selectedLabel || phase !== 'input') return
    const ok = selectedLabel === current.expectedSoundLabel
    updateHangul((h) => recordHangulAttempt(h, current.progressKey, ok))
    if (ok) {
      playSound('success')
      setScore((s) => s + 1)
      setFeedback({
        tone: 'success',
        title: `Richtig! ${current.expectedSoundLabel}`,
        summary: current.explanation,
      })
    } else {
      playSound('error')
      setFeedback({
        tone: 'danger',
        title: `Richtig wäre ${current.expectedSoundLabel}`,
        summary: current.explanation,
      })
    }
    setPhase('feedback')
  }

  const handleNext = () => {
    if (!quizItems) return
    if (index + 1 >= quizItems.length) {
      playSound('complete')
      setFinished(true)
      return
    }
    const nextIdx = index + 1
    setIndex(nextIdx)
    setSelectedLabel(null)
    setPhase('input')
    setFeedback(null)
    speak(quizItems[nextIdx].word)
  }

  const levelTone = useMemo(
    () => ({ 0: 'neutral', 1: 'accent', 2: 'warning', 3: 'success' }) as const,
    [],
  )

  if (quizItems) {
    if (finished) {
      const pct = Math.round((score / Math.max(1, quizItems.length)) * 100)
      return (
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-4">
          <Card className="flex flex-col items-center text-center">
            <ProgressRing value={pct} max={100} size={88} strokeWidth={7} tone={pct >= 75 ? 'success' : 'accent'}>
              {pct}%
            </ProgressRing>
            <h2 className="mt-4 text-xl font-bold text-label">받침-Check abgeschlossen</h2>
            <p className="mt-1 text-sm text-label-2">
              {score} von {quizItems.length} Endlauten richtig erkannt.
            </p>
            <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
              <Button variant="secondary" fullWidth onClick={startQuiz}>
                <RotateCcw size={16} /> Neue Runde
              </Button>
              <Button variant="primary" fullWidth onClick={exitQuiz}>
                Zur 받침-Übersicht
              </Button>
            </div>
          </Card>
        </div>
      )
    }

    if (current) {
      return (
        <ExerciseShell
          progress={(index + (phase === 'feedback' ? 1 : 0)) / quizItems.length}
          progressLabel={`${index + 1} / ${quizItems.length}`}
          onClose={exitQuiz}
          prompt="Welcher der 7 realen Endlaute wird hier gehört?"
          target={`${current.word} — ${current.german}`}
          audio={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => speak(current.word)}
                aria-label="Wort anhören"
                className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95"
              >
                <Volume2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => speakSlow(current.word)}
                aria-label="Langsam anhören"
                className="inline-flex h-11 items-center rounded-full border border-separator bg-surface-2 px-2.5 text-xs font-semibold text-label-2 transition hover:bg-accent-soft hover:text-label"
              >
                0,75×
              </button>
            </div>
          }
          phase={phase}
          onCheck={handleCheck}
          onNext={handleNext}
          checkDisabled={!selectedLabel}
          nextLabel={index + 1 >= quizItems.length ? 'Ergebnis' : 'Weiter'}
          handedness={settings.handedness}
          feedback={feedback}
        >
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
            <div className="rounded-2xl border border-separator bg-surface px-8 py-5 text-center shadow-sm">
              <p className="text-4xl font-bold text-label sm:text-5xl">{current.word}</p>
              <p className="mt-1 text-sm text-label-2">{current.german}</p>
            </div>

            <div className="grid w-full max-w-lg grid-cols-4 gap-2 sm:grid-cols-7">
              {CODA_OPTIONS.map((opt) => {
                const chosen = selectedLabel === opt.label
                const isCorrect = phase === 'feedback' && opt.label === current.expectedSoundLabel
                const isWrongChosen = phase === 'feedback' && chosen && !isCorrect
                return (
                  <button
                    key={opt.sound}
                    type="button"
                    disabled={phase !== 'input'}
                    onClick={() => {
                      playSound('tap')
                      setSelectedLabel(opt.label)
                    }}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-2xl border px-2 py-2 transition active:scale-95 ${
                      isCorrect
                        ? 'border-success bg-success/15 text-success'
                        : isWrongChosen
                          ? 'border-danger bg-danger/15 text-danger'
                          : chosen
                            ? 'border-accent bg-accent text-white shadow-sm'
                            : 'border-separator bg-surface text-label hover:bg-accent-soft'
                    }`}
                  >
                    <span className="text-lg font-bold">{opt.label}</span>
                    <span className={`text-[11px] ${chosen && phase === 'input' ? 'text-white/85' : 'text-label-2'}`}>
                      {opt.roman}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </ExerciseShell>
      )
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="받침 · Auslautkonsonanten"
        subtitle="7 reale Endlaute im Auslaut & alle 11 zusammengesetzten Doppel-받침"
        right={
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={startQuiz}>
              <CheckCircle2 size={16} /> Endlaut-Check
            </Button>
            <Button variant="secondary" size="sm" onClick={onBack}>
              <ArrowLeft size={16} /> Übersicht
            </Button>
          </div>
        }
        below={
          <SegmentedControl<BatchimTab>
            label="받침-Ansicht"
            value={tab}
            onChange={setTab}
            fullWidth
            options={[
              { value: 'real7', label: '7 reale Endlaute' },
              { value: 'compound11', label: '11 Doppel-받침' },
            ]}
          />
        }
      />

      {tab === 'real7' && (
        <div className="space-y-3">
          <Card>
            <p className="text-sm text-label-2">
              Egal welcher Konsonant am Silbenende steht: Vor einer Pause oder einem weiteren Konsonanten werden alle Auslaute auf genau{' '}
              <strong className="font-semibold text-label">7 hörbare Grundlaute</strong> reduziert (ㄱ, ㄴ, ㄷ, ㄹ, ㅁ, ㅂ, ㅇ).
            </p>
          </Card>

          {REAL_BATCHIM_SOUNDS.map((entry) => {
            const prog = getItemProgress(hangul, hangulKey('batchim', entry.sound))
            return (
              <Card key={entry.sound}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-xl font-bold text-accent">
                      {entry.hangulLabel}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-label">
                          Endlaut {entry.hangulLabel} ({entry.sound})
                        </h2>
                        <Badge tone={levelTone[prog.level]}>{LEVEL_LABELS[prog.level]}</Badge>
                      </div>
                      <p className="text-xs text-label-2">{entry.descriptionDe}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {entry.letters.map((ch) => (
                      <span
                        key={ch}
                        className="inline-grid h-8 min-w-8 place-items-center rounded-lg border border-separator bg-surface-2 px-1.5 text-sm font-bold text-label"
                      >
                        {ch}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {entry.examples.map((ex) => (
                    <button
                      key={ex.korean}
                      type="button"
                      onClick={() => {
                        updateHangul((h) => markHangulSeen(h, hangulKey('batchim', entry.sound)))
                        speak(ex.korean)
                      }}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-separator bg-surface-2 px-3 py-1.5 text-left transition hover:border-accent/50 hover:bg-accent-soft active:scale-95"
                    >
                      <Volume2 size={15} className="shrink-0 text-accent" />
                      <span className="text-sm font-bold text-label">{ex.korean}</span>
                      <span className="text-xs font-medium text-accent">[{ex.pronunciation}]</span>
                      <span className="text-xs text-label-2">{ex.german}</span>
                    </button>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {tab === 'compound11' && (
        <div className="space-y-3">
          <Card>
            <p className="text-sm text-label-2">
              Bei den <strong className="font-semibold text-label">11 zusammengesetzten 받침 (겹받침)</strong> wird vor einem Konsonanten oder am Wortende nur ein Laut gesprochen. Folgt ein Vokal (ㅇ), wandert der zweite Konsonant in die nächste Silbe.
            </p>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2">
            {COMPOUND_BATCHIM.map((entry) => {
              const prog = getItemProgress(hangul, hangulKey('batchim', entry.jamo))
              return (
                <Card key={entry.jamo} className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-warning/15 text-2xl font-bold text-warning">
                          {entry.jamo}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-label">
                              {entry.components[0]} + {entry.components[1]}
                            </span>
                            <Badge tone="accent">[{entry.codaSound}]</Badge>
                          </div>
                          <p className="text-xs text-label-2">{entry.name}</p>
                        </div>
                      </div>
                      <Badge tone={levelTone[prog.level]}>{LEVEL_LABELS[prog.level]}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-label-2">{entry.soundDe}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-separator bg-surface-2 px-3 py-2">
                    <div className="min-w-0">
                      <span className="text-base font-bold text-label">{entry.example.korean}</span>{' '}
                      <span className="text-xs font-semibold text-accent">[{entry.example.pronunciation}]</span>
                      <p className="truncate text-xs text-label-2">{entry.example.german}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          updateHangul((h) => markHangulSeen(h, hangulKey('batchim', entry.jamo)))
                          speak(entry.example.korean)
                        }}
                        aria-label={`${entry.example.korean} anhören`}
                        className="grid h-10 w-10 place-items-center rounded-full border border-separator bg-surface text-label transition hover:bg-accent-soft active:scale-95"
                      >
                        <Volume2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateHangul((h) => markHangulSeen(h, hangulKey('batchim', entry.jamo)))
                          speakSlow(entry.example.korean)
                        }}
                        aria-label={`${entry.example.korean} langsam anhören`}
                        className="inline-flex h-10 items-center rounded-full border border-separator bg-surface px-2 text-xs font-semibold text-label-2 hover:bg-accent-soft"
                      >
                        0,75×
                      </button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
