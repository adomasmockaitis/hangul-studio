import { useMemo, useRef, useState } from 'react'
import { Award, Check, RotateCcw, Sparkles, X } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import { HangulKeyboard, useDubeolsikInput } from '../../components/HangulKeyboard'
import { Badge, Button, Card, ProgressRing } from '../../components/ui'
import { MASTERY_RULES, type CurriculumModule } from '../../data/curriculumModules'
import { stamp } from '../../lib/clock'
import {
  evaluateQuickTest,
  isWriteAnswerCorrect,
  recordQuickTestResult,
  type QuickTestAnswer,
  type QuickTestEvaluation,
} from '../../lib/curriculum'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'

export interface QuickTestProps {
  module: CurriculumModule
  onClose: () => void
}

/**
 * „Ich kann das schon“-Schnelltest (6 Fragen) im einheitlichen No-Scroll-ExerciseShell.
 * Unterstützt `choice` und `write` (mit virtueller 2-Set-Tastatur `HangulKeyboard`).
 */
export function QuickTest({ module, onClose }: QuickTestProps) {
  const { settings, updateSettings, updateCurriculum } = useApp()
  const questions = module.quickTest

  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null)
  const [writeText, setWriteText] = useState('')
  const [answers, setAnswers] = useState<QuickTestAnswer[]>([])
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [evaluation, setEvaluation] = useState<QuickTestEvaluation | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const current = questions[index]

  const canCheck = useMemo(() => {
    if (!current || phase !== 'input') return false
    if (current.type === 'choice') return selectedChoice !== null
    return writeText.trim().length > 0
  }, [current, phase, selectedChoice, writeText])

  const handleCheck = () => {
    if (!current || phase !== 'input' || !canCheck) return

    let answer: QuickTestAnswer
    let isCorrect = false
    let expectedText = ''

    if (current.type === 'choice') {
      answer = { questionId: current.id, type: 'choice', selectedIndex: selectedChoice }
      isCorrect = selectedChoice === current.correctIndex
      expectedText = current.options[current.correctIndex] ?? ''
    } else {
      answer = { questionId: current.id, type: 'write', text: writeText }
      isCorrect = isWriteAnswerCorrect(writeText, current.acceptedAnswers)
      expectedText = current.acceptedAnswers[0] ?? ''
    }

    playSound(isCorrect ? 'success' : 'error')
    setAnswers((prev) => [...prev.filter((a) => a.questionId !== current.id), answer])
    setFeedback({
      tone: isCorrect ? 'success' : 'danger',
      title: isCorrect ? 'Richtig!' : `Lösung: ${expectedText}`,
      summary: current.explanation,
    })
    setPhase('feedback')
  }

  const handleNext = () => {
    if (phase !== 'feedback') return
    const nextIdx = index + 1
    if (nextIdx >= questions.length) {
      const result = evaluateQuickTest(questions, answers)
      const now = stamp()
      updateCurriculum((prev) => recordQuickTestResult(prev, module.id, result, now))
      if (result.passedGold) playSound('complete')
      setEvaluation(result)
      return
    }
    setIndex(nextIdx)
    setPhase('input')
    setSelectedChoice(null)
    setWriteText('')
    setFeedback(null)
  }

  const handleRetry = () => {
    setIndex(0)
    setPhase('input')
    setSelectedChoice(null)
    setWriteText('')
    setAnswers([])
    setFeedback(null)
    setEvaluation(null)
  }

  const dubeolsik = useDubeolsikInput({
    value: writeText,
    onChange: setWriteText,
    enabled: current?.type === 'write' && phase === 'input',
    onEnter: () => {
      if (phase === 'input' && canCheck) handleCheck()
      else if (phase === 'feedback') handleNext()
    },
  })

  if (evaluation) {
    const pct = Math.round(evaluation.ratio * 100)
    const thresholdPct = Math.round(MASTERY_RULES.goldQuickTestThreshold * 100)

    return (
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <Card className="text-center">
          <div className="flex flex-col items-center gap-3 py-2">
            <ProgressRing
              value={pct}
              max={100}
              size={84}
              strokeWidth={7}
              tone={evaluation.passedGold ? 'success' : 'warning'}
              label="Schnelltest-Ergebnis"
            >
              <span className="text-base font-bold text-label">{pct}%</span>
            </ProgressRing>

            <Badge tone={evaluation.passedGold ? 'success' : 'warning'}>
              {evaluation.passedGold ? (
                <>
                  <Award size={14} /> Gold-Abzeichen freigeschaltet
                </>
              ) : (
                <>
                  <Sparkles size={14} /> Ab {thresholdPct} % gibt es direkt Gold
                </>
              )}
            </Badge>

            <h2 className="text-xl font-bold text-label">
              {evaluation.passedGold ? 'Stark – Modul gemeistert!' : 'Guter Check – noch etwas Übung'}
            </h2>
            <p className="max-w-md text-sm text-label-2 tabular-nums">
              {evaluation.score} von {evaluation.total} Fragen richtig beantwortet in {module.title}.
            </p>

            <div className="mt-2 flex flex-wrap justify-center gap-2.5">
              <Button variant="primary" onClick={onClose}>
                Zurück zum Modul
              </Button>
              <Button variant="secondary" onClick={handleRetry}>
                <RotateCcw size={16} />
                Nochmal versuchen
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-label">Auswertung im Detail</h3>
          <ul className="divide-y divide-separator">
            {evaluation.outcomes.map((outcome, i) => {
              const q = questions[i]
              return (
                <li key={outcome.questionId} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                      outcome.correct ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
                    }`}
                  >
                    {outcome.correct ? <Check size={14} /> : <X size={14} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-label">{q?.prompt.ko}</p>
                    <p className="text-xs text-label-2">
                      Deine Antwort: <span className="font-medium text-label">{outcome.given || '—'}</span>
                      {!outcome.correct && (
                        <>
                          {' · '}Lösung: <span className="font-semibold text-success">{outcome.expected}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <Badge tone="neutral">{outcome.type === 'write' ? 'Schreiben' : 'Auswahl'}</Badge>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    )
  }

  if (!current) return null

  const progress = (index + (phase === 'feedback' ? 1 : 0)) / Math.max(1, questions.length)

  return (
    <div className="fixed inset-0 z-40 bg-page">
      <ExerciseShell
        progress={progress}
        progressLabel={`${index + 1} / ${questions.length}`}
        onClose={onClose}
        closeLabel="Schnelltest abbrechen"
        prompt={current.prompt.de}
        target={current.prompt.ko}
        headerRight={
          <Badge tone={current.type === 'write' ? 'accent' : 'neutral'}>
            {current.type === 'write' ? 'Schreiben' : 'Auswahl'}
          </Badge>
        }
        phase={phase}
        onCheck={handleCheck}
        onNext={handleNext}
        checkDisabled={!canCheck}
        nextLabel={index + 1 >= questions.length ? 'Auswerten' : 'Weiter'}
        feedback={feedback}
        handedness={settings.handedness}
      >
        {current.type === 'choice' ? (
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {current.options.map((opt, optIdx) => {
                const isSelected = selectedChoice === optIdx
                const isRightOption = optIdx === current.correctIndex
                let style = 'border-separator bg-surface text-label hover:bg-surface-2'
                if (phase === 'feedback') {
                  if (isRightOption) {
                    style = 'border-success bg-success/12 text-label font-semibold'
                  } else if (isSelected) {
                    style = 'border-danger bg-danger/12 text-label'
                  } else {
                    style = 'border-separator bg-surface text-label-3 opacity-60'
                  }
                } else if (isSelected) {
                  style = 'border-accent bg-accent-soft text-accent font-semibold'
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={phase === 'feedback'}
                    onClick={() => {
                      playSound('tap')
                      setSelectedChoice(optIdx)
                    }}
                    className={`min-h-14 rounded-2xl border px-4 py-3 text-left text-base transition active:scale-[0.98] ${style}`}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col justify-between gap-2 overflow-y-auto py-1">
            <div className="space-y-1.5">
              <label htmlFor="quicktest-write-input" className="block text-xs font-medium text-label-2">
                Antwort auf Koreanisch eingeben (2-Set-Tastatur aktiv)
              </label>
              <input
                ref={inputRef}
                id="quicktest-write-input"
                type="text"
                value={writeText}
                disabled={phase === 'feedback'}
                onChange={(e) => setWriteText(e.target.value)}
                onKeyDown={dubeolsik.onKeyDown}
                onBlur={dubeolsik.onBlur}
                placeholder="Hangul tippen…"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-2xl border border-separator bg-surface px-4 py-3 text-xl font-semibold text-label outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-75"
              />
            </div>

            <HangulKeyboard
              layout={settings.keyboardLayout}
              onLayoutChange={(layout) => updateSettings({ keyboardLayout: layout })}
              onInputJamo={(jamo) => {
                if (phase !== 'input') return
                dubeolsik.inputJamo(jamo)
                inputRef.current?.focus()
              }}
              onBackspace={() => {
                if (phase !== 'input') return
                dubeolsik.backspace()
                inputRef.current?.focus()
              }}
              onSpace={() => {
                if (phase !== 'input') return
                dubeolsik.space()
                inputRef.current?.focus()
              }}
              onEnter={() => {
                if (phase === 'input' && canCheck) handleCheck()
                else if (phase === 'feedback') handleNext()
              }}
              className="shrink-0"
            />
          </div>
        )}
      </ExerciseShell>
    </div>
  )
}
