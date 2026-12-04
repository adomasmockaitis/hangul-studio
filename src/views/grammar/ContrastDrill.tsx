import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, RotateCcw, Snail, Volume2, X } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { Badge, Button, Card, EmptyState, PageHeader } from '../../components/ui'
import { diagnoseParticleError, type DiagnosisResult } from '../../lib/grammar/diagnosis'
import {
  buildContrastDrill,
  checkBlankAnswer,
  checkTranslationAnswer,
  getContrastSetMeta,
  gradeTranslationWithAi,
  recordGrammarSetResult,
  type DrillMode,
  type DrillTask,
} from '../../lib/grammar/drills'
import { recordSentenceOutcome } from '../../lib/grammar/templateEngine'
import type { GrammarSetId } from '../../lib/grammar/templates'
import { createPalmGuard } from '../../lib/palmGuard'
import { playSound } from '../../lib/sounds'
import { prepareRound, speakSentence, speakSlow, stopSpeech } from '../../lib/speech'
import { useApp } from '../../store'
import {
  GrammarDockTools,
  GrammarInputArea,
  recognizeGrammarCanvas,
  type GrammarInputMode,
} from './GrammarInput'

export interface ContrastDrillProps {
  onExit: () => void
  initialSet?: GrammarSetId
  initialMode?: DrillMode
  count?: number
}

const MODE_LABEL: Record<DrillMode, string> = {
  contrast: 'Kontrast-Drill',
  blitz: 'Blitz-Modus',
  pairs: 'Satzpaare',
  dialogues: 'Mini-Dialoge',
  translate: 'Übersetzung DE → KO',
}

export function ContrastDrill({
  onExit,
  initialSet = 'A',
  initialMode = 'contrast',
  count = 10,
}: ContrastDrillProps) {
  const { words, folders, settings, updateSettings, sentenceHistory, updateSentenceHistory } = useApp()

  const [seed, setSeed] = useState(() => Date.now())
  const [tasks, setTasks] = useState<DrillTask[]>(() =>
    buildContrastDrill({
      set: initialSet,
      mode: initialMode,
      count,
      seed,
      words,
      folders,
      sentenceHistory,
    }),
  )
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [inputMode, setInputMode] = useState<GrammarInputMode>('write')
  const [textValue, setTextValue] = useState('')
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [manualPending, setManualPending] = useState(false)
  const [results, setResults] = useState<{ id: string; ok: boolean }[]>([])

  const canvasRef = useRef<HangulCanvasHandle | null>(null)
  const palmGuard = useMemo(() => createPalmGuard(), [])
  const setMeta = getContrastSetMeta(initialSet)

  const current = tasks[index] as DrillTask | undefined
  const finished = index >= tasks.length

  useEffect(() => {
    const upcoming = tasks.slice(index, index + 4).map((t) => t.ko)
    if (upcoming.length) void prepareRound(upcoming, [], 1500)
    return () => {
      stopSpeech()
    }
  }, [index, tasks])

  const resetInputs = () => {
    setTextValue('')
    setSelectedOption(null)
    setStrokeCount(0)
    setErasing(false)
    setFeedback(null)
    setManualPending(false)
    canvasRef.current?.clear()
    setPhase('input')
  }

  const startNewRound = () => {
    const nextSeed = seed + 101
    setSeed(nextSeed)
    setTasks(
      buildContrastDrill({
        set: initialSet,
        mode: initialMode,
        count,
        seed: nextSeed,
        words,
        folders,
        sentenceHistory,
      }),
    )
    setIndex(0)
    setResults([])
    resetInputs()
  }

  const recordResult = (task: DrillTask, ok: boolean) => {
    setResults((prev) => [...prev, { id: task.id, ok }])
    updateSentenceHistory((h) => recordSentenceOutcome(h, task.id, ok))
    recordGrammarSetResult(task.set, ok)
  }

  const applyDiagnosisFeedback = (task: DrillTask, given: string, ok: boolean, customNote?: string) => {
    const blank = task.blanks[0]
    if (ok) {
      playSound('success')
      if (settings.autoSpeak) speakSentence(task.ko, 'ko')
      setFeedback({
        tone: 'success',
        title: 'Richtig!',
        summary: customNote || task.explanation,
        details: (
          <div className="space-y-2">
            <p lang="ko" className="text-base font-semibold text-label">{task.ko}</p>
            <p className="text-sm text-label-2">{task.de}</p>
            <p className="text-xs text-label-2">{task.explanation}</p>
          </div>
        ),
        detailsLabel: 'Satz & Regel',
      })
      return
    }

    playSound('error')
    let diag: DiagnosisResult | null = null
    if (blank && initialMode !== 'translate') {
      diag = diagnoseParticleError({
        noun: blank.noun,
        expectedParticle: blank.particle,
        expectedAnswer: blank.answer,
        givenAnswer: given,
        verbLemma: blank.verbLemma,
        verbForm: blank.verbForm,
        contextKind: blank.contextKind,
        sentenceKo: task.ko,
      })
    }

    setFeedback({
      tone: 'danger',
      title: `Nicht ganz · Lösung: ${blank?.answer ?? task.ko}`,
      summary: diag ? diag.summary : customNote || task.explanation,
      details: (
        <div className="space-y-3">
          <div>
            <p lang="ko" className="text-base font-semibold text-label">{task.ko}</p>
            <p className="text-xs text-label-2">{task.de}</p>
          </div>
          {diag ? (
            <ul className="space-y-2">
              {diag.steps.map((s) => (
                <li
                  key={s.step}
                  className={`rounded-xl border p-2.5 text-xs ${
                    s.isPrimary ? 'border-accent bg-accent-soft text-label' : 'border-separator bg-surface-2 text-label-2'
                  }`}
                >
                  <span className="font-semibold">{s.label}: </span>
                  <span>{s.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-label-2">{task.explanation}</p>
          )}
        </div>
      ),
      detailsLabel: '3-Schritte-Diagnose',
    })
  }

  const evaluateAnswer = async (explicitAnswer?: string) => {
    if (!current || phase !== 'input') return
    const blank = current.blanks[0]

    // Blitz-Modus oder direkte Auswahl
    if (explicitAnswer !== undefined) {
      const res = checkBlankAnswer(blank, explicitAnswer)
      recordResult(current, res.ok)
      applyDiagnosisFeedback(
        current,
        explicitAnswer,
        res.ok,
        res.usedAlternative ? `Auch richtig (${explicitAnswer})! ${current.explanation}` : undefined,
      )
      setPhase('feedback')
      return
    }

    if (initialMode === 'blitz') {
      if (!selectedOption) return
      const res = checkBlankAnswer(blank, selectedOption)
      recordResult(current, res.ok)
      applyDiagnosisFeedback(current, selectedOption, res.ok)
      setPhase('feedback')
      return
    }

    let userAnswer = textValue.trim()
    if (inputMode === 'write') {
      setPhase('checking')
      const expected = initialMode === 'translate' ? current.ko : blank.noun ? `${blank.noun}${blank.answer}` : blank.answer
      const rec = await recognizeGrammarCanvas(canvasRef.current, expected, settings)
      if (rec.via === 'manual' || !rec.text) {
        setManualPending(true)
        setPhase('feedback')
        setFeedback({
          tone: 'warning',
          title: 'Selbst-Check (Handschrift-Erkennung offline)',
          summary: `Erwartet: ${blank?.answer ?? current.ko} — War deine Schrift richtig?`,
          details: (
            <div className="space-y-2">
              <p lang="ko" className="text-base font-semibold text-label">{current.ko}</p>
              <p className="text-xs text-label-2">{current.explanation}</p>
            </div>
          ),
        })
        return
      }
      userAnswer = rec.text
    }

    if (initialMode === 'translate') {
      setPhase('checking')
      const exact = checkTranslationAnswer(current.ko, userAnswer)
      const graded = exact.ok ? exact : await gradeTranslationWithAi(current.de, current.ko, userAnswer)
      recordResult(current, graded.ok)
      applyDiagnosisFeedback(current, userAnswer, graded.ok, graded.feedback)
      setPhase('feedback')
      return
    }

    const res = checkBlankAnswer(blank, userAnswer)
    recordResult(current, res.ok)
    applyDiagnosisFeedback(
      current,
      userAnswer,
      res.ok,
      res.usedAlternative ? `Auch richtig (${userAnswer})! ${current.explanation}` : undefined,
    )
    setPhase('feedback')
  }

  const handleManualGrade = (ok: boolean) => {
    if (!current || !manualPending) return
    setManualPending(false)
    recordResult(current, ok)
    applyDiagnosisFeedback(current, ok ? current.answer : '', ok)
  }

  const handleNext = () => {
    if (manualPending) return
    setIndex((i) => i + 1)
    resetInputs()
  }

  const handleSkip = () => {
    if (!current) return
    recordResult(current, false)
    setIndex((i) => i + 1)
    resetInputs()
  }

  if (finished) {
    const right = results.filter((r) => r.ok).length
    const total = results.length || tasks.length
    const pct = total ? Math.round((right / total) * 100) : 0
    return (
      <div className="mx-auto w-full max-w-2xl p-4">
        <PageHeader title={MODE_LABEL[initialMode]} subtitle={setMeta.title} />
        <Card>
          <EmptyState
            badge={<Badge tone={pct >= 75 ? 'success' : 'warning'}>{pct} % richtig</Badge>}
            title={`${right} von ${total} Aufgaben gelöst`}
            description="Richtig gelöste Sätze erhalten automatisch den 48-Stunden-Cooldown, damit keine Langeweile entsteht."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={startNewRound}>
                  <RotateCcw size={16} /> Neue Runde
                </Button>
                <Button variant="secondary" onClick={onExit}>
                  Zurück zum Labor
                </Button>
              </div>
            }
          />
        </Card>
      </div>
    )
  }

  if (!current) return null

  const isBlitz = initialMode === 'blitz'
  const isTranslate = initialMode === 'translate'
  const blank = current.blanks[0]
  const options = current.options[0] ?? []
  const checkDisabled = isBlitz
    ? !selectedOption
    : inputMode === 'write'
      ? strokeCount === 0
      : !textValue.trim()

  const showNullQuick =
    !isBlitz &&
    !isTranslate &&
    (initialSet === 'B' || initialSet === 'G' || blank?.particle === '∅')

  const renderSentenceWithHighlight = (masked: string) => {
    const parts = masked.split('(___)')
    if (parts.length === 1) return masked
    return parts.map((seg, i) => (
      <span key={i}>
        {seg}
        {i < parts.length - 1 && (
          <span className="mx-1 inline-block min-w-12 rounded-xl border border-dashed border-accent bg-accent-soft px-2.5 py-0.5 text-center text-accent">
            {phase === 'feedback' && !manualPending ? blank?.answer : '___'}
          </span>
        )}
      </span>
    ))
  }

  return (
    <ExerciseShell
      progress={index / tasks.length}
      progressLabel={`${index + 1} / ${tasks.length}`}
      onClose={onExit}
      handedness={settings.handedness}
      palmGuard={palmGuard}
      phase={phase}
      onCheck={() => void evaluateAnswer()}
      onNext={handleNext}
      onSkip={phase === 'input' ? handleSkip : undefined}
      onRetry={
        phase === 'feedback' && !manualPending
          ? () => resetInputs()
          : undefined
      }
      checkDisabled={checkDisabled}
      nextDisabled={manualPending}
      prompt={`${MODE_LABEL[initialMode]} · ${setMeta.badge}`}
      target={isTranslate ? current.de : current.de}
      audio={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={phase === 'input' && isTranslate}
            onClick={() => speakSentence(phase === 'feedback' ? current.ko : current.koMasked.replace(/\(___\)/g, ' '), 'ko')}
            aria-label="Satz anhören"
            title="Satz anhören"
            className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft disabled:opacity-40"
          >
            <Volume2 size={18} />
          </button>
          <button
            type="button"
            disabled={phase === 'input' && isTranslate}
            onClick={() => speakSlow(phase === 'feedback' ? current.ko : current.koMasked.replace(/\(___\)/g, ' '), 'ko')}
            aria-label="Langsam anhören"
            title="Langsam (75 %)"
            className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft disabled:opacity-40"
          >
            <Snail size={18} />
          </button>
        </div>
      }
      feedback={feedback}
      dockTools={
        !isBlitz ? (
          <GrammarDockTools
            mode={inputMode}
            onModeChange={(next) => {
              setInputMode(next)
              setErasing(false)
            }}
            canvasRef={canvasRef}
            erasing={erasing}
            onErasingChange={setErasing}
            strokeCount={strokeCount}
            disabled={phase !== 'input'}
            showNullQuick={showNullQuick}
            onInsertNull={() => {
              if (phase === 'input') void evaluateAnswer('∅')
            }}
          />
        ) : null
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2.5">
        {/* Aufgaben-Karte */}
        <Card className="shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="accent">Set {current.set}</Badge>
            {blank?.hint && (
              <span className="text-xs font-medium text-label-2">Hinweis: {blank.hint}</span>
            )}
            {isTranslate && current.deHint && (
              <span className="text-xs font-medium text-label-2">Bausteine: {current.deHint}</span>
            )}
          </div>

          {isTranslate ? (
            <p className="mt-2 text-lg font-semibold text-label sm:text-xl">
              Übersetze ins Koreanische: <span className="text-accent">{current.de}</span>
            </p>
          ) : (
            <p lang="ko" className="mt-2 text-xl font-bold leading-relaxed text-label sm:text-2xl">
              {renderSentenceWithHighlight(current.koMasked)}
            </p>
          )}
        </Card>

        {/* Selbst-Check bei Offline-Handschrift */}
        {manualPending && (
          <Card className="shrink-0 border-warning/40 bg-warning/10">
            <p className="text-sm font-semibold text-label">
              Musterlösung: <span lang="ko" className="text-accent">{blank?.answer ?? current.ko}</span>
            </p>
            <p className="mt-1 text-xs text-label-2">Vergleiche deine Handschrift und bewerte selbst:</p>
            <div className="mt-2.5 flex gap-2">
              <Button variant="primary" size="sm" onClick={() => handleManualGrade(true)}>
                <Check size={16} /> War richtig
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleManualGrade(false)}>
                <X size={16} /> War falsch
              </Button>
            </div>
          </Card>
        )}

        {/* Eingabefläche */}
        {isBlitz ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 content-center gap-2.5 sm:gap-3">
            {options.map((opt) => {
              const isSelected = selectedOption === opt
              const isCorrectOpt = phase === 'feedback' && opt === blank?.answer
              const isWrongSelected = phase === 'feedback' && isSelected && opt !== blank?.answer
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={phase !== 'input'}
                  onClick={() => {
                    setSelectedOption(opt)
                    void evaluateAnswer(opt)
                  }}
                  lang="ko"
                  className={`flex min-h-16 items-center justify-center rounded-2xl border px-4 py-3 text-xl font-bold transition active:scale-[0.97] ${
                    isCorrectOpt
                      ? 'border-success bg-success/15 text-success'
                      : isWrongSelected
                        ? 'border-danger bg-danger/15 text-danger'
                        : isSelected
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-separator bg-surface text-label hover:bg-fill-4'
                  }`}
                >
                  {opt === '∅' ? 'Ø (keine)' : opt}
                </button>
              )
            })}
          </div>
        ) : (
          <GrammarInputArea
            mode={inputMode}
            textValue={textValue}
            onTextChange={setTextValue}
            onSubmit={() => void evaluateAnswer()}
            placeholder={isTranslate ? 'Koreanischen Satz eingeben…' : 'Partikel oder Form eingeben…'}
            canvasRef={canvasRef}
            syllableCount={isTranslate ? 6 : Math.max(2, Array.from(blank?.answer ?? '').length)}
            erasing={erasing}
            onErasingChange={setErasing}
            onStrokeCountChange={setStrokeCount}
            palmGuard={palmGuard}
            settings={settings}
            onPenOnlyChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
            onLayoutChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
            disabled={phase !== 'input'}
          />
        )}
      </div>
    </ExerciseShell>
  )
}
