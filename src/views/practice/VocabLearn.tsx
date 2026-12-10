import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Eye, EyeOff, GraduationCap, Sparkles } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Badge, Button, Card, EmptyState, PageHeader, SegmentedControl } from '../../components/ui'
import { aiRouter } from '../../lib/aiRouter'
import { checkHandwriting } from '../../lib/handwritingCheck'
import { normalizeKorean } from '../../lib/hangul'
import { createPalmGuard } from '../../lib/palmGuard'
import { SMART, type Selection } from '../../lib/selection'
import { playSound } from '../../lib/sounds'
import { prepareUpcomingWords, speak, stopSpeech } from '../../lib/speech'
import { currentStreak, weakWordIds } from '../../lib/srs'
import {
  matchesContextAnswer,
  recordSentenceHistory,
  resolveContextSentence,
  type ContextSentence,
} from '../../lib/vocab/contextSentence'
import {
  advanceMicroLoop,
  buildVocabSession,
  createMicroLoop,
  currentMicroLoopStep,
  gradeForIntroducedWord,
  microLoopProgress,
  type MicroLoopSession,
} from '../../lib/vocab/session'
import { useApp } from '../../store'
import type { WordItem } from '../../types'
import { AudioControls } from './AudioControls'
import { FolderFilter } from './FolderFilter'
import { PracticeDone, type PracticeDoneItem } from './PracticeDone'
import { PracticeDockTools, PracticeInput, type PracticeInputMode } from './PracticeInput'

export interface VocabLearnProps {
  onExit: () => void
  initialSelection?: Selection
  autoStart?: boolean
}

const STAGE_META = {
  intro: {
    badge: 'Stufe 1 · Kennenlernen',
    instruction: 'Schau dir das Wort an, höre zu und schreibe es mit blasser Vorlage.',
  },
  recall: {
    badge: 'Stufe 2 · Abruf',
    instruction: 'Koreanisch verdeckt – schreibe das Wort jetzt aus dem Gedächtnis.',
  },
  context: {
    badge: 'Stufe 3 · Kontext-Lückensatz',
    instruction: 'Setze das passende Wort in den Lückensatz ein.',
  },
} as const

export function VocabLearn({ onExit, initialSelection = SMART, autoStart = false }: VocabLearnProps) {
  const {
    words,
    folders,
    settings,
    updateSettings,
    activity,
    reviewLog,
    recordReview,
    sentenceHistory,
    updateSentenceHistory,
  } = useApp()

  const palmGuard = useMemo(() => createPalmGuard(), [])
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const weak = useMemo(() => weakWordIds(reviewLog, words), [reviewLog, words])

  const [selection, setSelection] = useState<Selection>(initialSelection)
  const [batchSize, setBatchSize] = useState<'3' | '5' | '10'>('5')
  const [loop, setLoop] = useState<MicroLoopSession | null>(null)
  const [finishedItems, setFinishedItems] = useState<PracticeDoneItem[] | null>(null)
  const [doneLog, setDoneLog] = useState<PracticeDoneItem[]>([])

  const [inputMode, setInputMode] = useState<PracticeInputMode>('canvas')
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [penOnly, setPenOnly] = useState(settings.penOnlyMode)
  const [strokeWidth, setStrokeWidth] = useState(settings.strokeWidth)
  const [typed, setTyped] = useState('')
  const [showTemplate, setShowTemplate] = useState(true)
  const [showStrokeHelp, setShowStrokeHelp] = useState(false)
  const [manualPending, setManualPending] = useState<{ expected: string; label: string } | null>(null)

  const [contextSentence, setContextSentence] = useState<ContextSentence | null>(null)
  const [contextLoading, setContextLoading] = useState(false)
  const lastStepCorrectRef = useRef(false)
  const autoStartedRef = useRef(false)

  const previewSession = useMemo(
    () => buildVocabSession(words, folders, { selection, mode: 'new', limit: Number(batchSize), weakIds: weak }),
    [words, folders, selection, batchSize, weak],
  )

  const startSession = useCallback(
    (sourceWords: WordItem[]) => {
      if (!sourceWords.length) return
      prepareUpcomingWords(sourceWords)
      setLoop(createMicroLoop(sourceWords))
      setDoneLog([])
      setFinishedItems(null)
      setPhase('input')
      setFeedback(null)
      setTyped('')
      setStrokeCount(0)
      setErasing(false)
      setManualPending(null)
      setShowStrokeHelp(false)
      setShowTemplate(true)
      canvasRef.current?.clear()
    },
    [],
  )

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return
    autoStartedRef.current = true
    if (previewSession.picks.length) {
      startSession(previewSession.picks.map((p) => p.word))
    }
  }, [autoStart, previewSession.picks, startSession])

  useEffect(() => () => stopSpeech(), [])

  const currentStep = loop ? currentMicroLoopStep(loop) : null
  const currentWord = currentStep?.word
  const currentStage = currentStep?.stage

  // Stufe 1 automatisch vorlesen & blasse Vorlage aktivieren; Stufe 3 Kontext-Satz laden
  useEffect(() => {
    if (!currentWord || !currentStage) return
    setShowTemplate(currentStage === 'intro')
    setShowStrokeHelp(false)
    setManualPending(null)
    setContextSentence(null)

    if (currentStage === 'intro') {
      speak(currentWord.korean)
    } else if (currentStage === 'context') {
      let active = true
      setContextLoading(true)
      void resolveContextSentence(currentWord, {
        history: sentenceHistory,
        useAi: settings.autoExamples && aiRouter.hasKey(),
      })
        .then((ctx) => {
          if (active) setContextSentence(ctx)
        })
        .finally(() => {
          if (active) setContextLoading(false)
        })
      return () => {
        active = false
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWord?.id, currentStage])

  const resetCurrentInput = useCallback(() => {
    canvasRef.current?.clear()
    setStrokeCount(0)
    setErasing(false)
    setTyped('')
    setFeedback(null)
    setManualPending(null)
    setPhase('input')
    lastStepCorrectRef.current = false
  }, [])

  const finalizeStepResult = useCallback(
    (
      correct: boolean,
      info: {
        read?: string
        tip?: string
        note?: string
        method?: string
      } = {},
    ) => {
      if (!currentStep) return
      const { word, stage } = currentStep
      lastStepCorrectRef.current = correct
      playSound(correct ? 'success' : 'error')

      if (stage === 'context' && contextSentence) {
        updateSentenceHistory((h) =>
          recordSentenceHistory(h, contextSentence.historyKey, { correct }),
        )
      }

      if (stage === 'intro' || correct) {
        speak(stage === 'context' && contextSentence ? contextSentence.ko : word.korean)
      }

      const expectedDisplay =
        stage === 'context' && contextSentence ? contextSentence.answer : word.korean

      const detailsNode = (
        <div className="space-y-3">
          {stage === 'context' && contextSentence && (
            <div className="rounded-xl border border-separator bg-surface-2 p-3">
              <p className="font-ko text-base font-semibold text-label">{contextSentence.ko}</p>
              <p className="mt-1 text-xs text-label-2">{contextSentence.de}</p>
            </div>
          )}
          {info.note && <p className="text-xs text-label-2">{info.note}</p>}
          <StrokeOrder text={expectedDisplay} mode={settings.strokeOrderStyle} embedded />
        </div>
      )

      if (correct) {
        const nextHint =
          stage === 'intro'
            ? 'Weiter zu Stufe 2: Verdeckter Abruf.'
            : stage === 'recall'
              ? 'Weiter zu Stufe 3: Kontext-Lückensatz.'
              : 'Wort vollständig eingeführt und für FSRS aktiviert!'
        setFeedback({
          tone: 'success',
          title: stage === 'context' ? 'Eingeführt!' : 'Richtig!',
          summary: info.tip ? `${info.tip} · ${nextHint}` : nextHint,
          detailsLabel: 'Strichfolge & Satz',
          details: detailsNode,
        })
      } else {
        setFeedback({
          tone: 'danger',
          title: 'Noch nicht ganz',
          summary: `${info.read ? `Erkannt: „${info.read}“ · ` : ''}Lösung: „${expectedDisplay}“ (${word.german})`,
          detailsLabel: 'Lösung & Strichfolge',
          details: detailsNode,
        })
      }
      setPhase('feedback')
    },
    [contextSentence, currentStep, settings.strokeOrderStyle, updateSentenceHistory],
  )

  const handleCheck = async () => {
    if (!currentStep || phase !== 'input') return
    const { word, stage } = currentStep
    const expected =
      stage === 'context' && contextSentence ? contextSentence.answer : word.korean

    if (inputMode === 'keyboard') {
      const val = typed.trim()
      if (!val) return
      const ok =
        stage === 'context' && contextSentence
          ? matchesContextAnswer(val, contextSentence, word)
          : normalizeKorean(val) === normalizeKorean(word.korean)
      finalizeStepResult(ok, { read: val })
      return
    }

    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) {
      setFeedback({
        tone: 'warning',
        title: 'Noch nichts geschrieben',
        summary: 'Schreibe das Wort ins Zeichenfeld oder wechsle per Tastatur-Symbol zur Eingabe.',
      })
      return
    }

    setPhase('checking')
    setFeedback(null)

    const res = await checkHandwriting({
      expected,
      strokes,
      pngBase64: () => canvasRef.current?.exportPng() ?? '',
      checkOrder: settings.checkOrder,
      geminiTimeoutSec: settings.geminiTimeoutSec,
      writingTips: settings.writingTips,
      tipThreshold: settings.tipThreshold,
    })

    if (res.method === 'manual') {
      setManualPending({
        expected,
        label: stage === 'context' && contextSentence ? contextSentence.de : word.german,
      })
      setPhase('input')
      return
    }

    const ok =
      res.ok ||
      (stage === 'context' && contextSentence
        ? matchesContextAnswer(res.read, contextSentence, word)
        : false)

    finalizeStepResult(ok, {
      read: res.read,
      tip: res.tip,
      note: res.note,
      method: res.method,
    })
  }

  const handleNext = () => {
    if (!loop || !currentStep) return
    const wasCorrect = lastStepCorrectRef.current
    const stepWord = currentStep.word
    const stepState = currentStep.state

    const adv = advanceMicroLoop(loop, wasCorrect)
    setLoop(adv.session)

    if (adv.wordIntroduced) {
      const grade = gradeForIntroducedWord(stepState.mistakes)
      recordReview(stepWord.id, stepState.mistakes === 0, { dir: 'deko', grade })
      const entry: PracticeDoneItem = {
        id: stepWord.id,
        korean: stepWord.korean,
        german: stepWord.german,
        correct: stepState.mistakes === 0,
        note: stepState.mistakes === 0 ? 'Ohne Fehler eingeführt' : `${stepState.mistakes} Korrektur(en) auf dem Weg`,
      }
      const nextLog = [...doneLog, entry]
      setDoneLog(nextLog)
      if (adv.nextStage === 'done') {
        setFinishedItems(nextLog)
        setLoop(null)
        return
      }
    }

    resetCurrentInput()
  }

  if (finishedItems) {
    const { days } = currentStreak(activity)
    return (
      <PracticeDone
        title="Neue Wörter eingeführt!"
        subtitle={`${finishedItems.length} ${finishedItems.length === 1 ? 'Wort hat' : 'Wörter haben'} alle 3 Stufen abgeschlossen und starten jetzt im FSRS.`}
        correctCount={finishedItems.filter((i) => i.correct).length}
        totalCount={finishedItems.length}
        streakDays={days}
        items={finishedItems}
        onRepeat={() => startSession(previewSession.picks.map((p) => p.word))}
        repeatLabel="Nächste neue Wörter"
        onExit={onExit}
      />
    )
  }

  if (loop && currentStep) {
    const { word, stage, stageNumber } = currentStep
    const prog = microLoopProgress(loop)
    const meta = STAGE_META[stage]

    let promptNode: string = meta.badge
    let targetDisplay: string = word.german

    if (stage === 'intro') {
      promptNode = `${meta.badge} · ${word.german}`
      targetDisplay = word.korean
    } else if (stage === 'recall') {
      promptNode = `${meta.badge} · Schreibe auf Koreanisch`
      targetDisplay = word.german
    } else {
      promptNode = `${meta.badge} · ${contextLoading ? 'Lade Satz…' : (contextSentence?.de ?? word.german)}`
      targetDisplay = contextLoading
        ? 'Lückensatz wird vorbereitet…'
        : (contextSentence?.clozeKo ?? `___ (${word.german})`)
    }

    const templateForCanvas = stage === 'intro' ? word.korean : ''
    const checkDisabled =
      Boolean(manualPending) ||
      (stage === 'context' && contextLoading) ||
      (inputMode === 'keyboard' ? !typed.trim() : strokeCount === 0)

    return (
      <>
        <ExerciseShell
          className="fixed inset-0 z-[45]"
          progress={prog.ratio}
          progressLabel={`Wort ${Math.min(loop.currentIndex + 1, loop.words.length)}/${loop.words.length} · ${stageNumber}/3`}
          onClose={() => {
            stopSpeech()
            setLoop(null)
            if (autoStart) onExit()
          }}
          prompt={promptNode}
          target={<span className={stage === 'intro' || stage === 'context' ? 'font-ko' : ''}>{targetDisplay}</span>}
          audio={stage === 'intro' ? <AudioControls text={word.korean} compact /> : undefined}
          headerRight={
            stage === 'intro' ? (
              <button
                type="button"
                onClick={() => setShowStrokeHelp((v) => !v)}
                aria-label="Strichfolge anzeigen"
                className="inline-flex h-11 items-center gap-1 rounded-full border border-separator bg-surface-2 px-3 text-xs font-medium text-label transition hover:bg-accent-soft"
              >
                {showStrokeHelp ? <EyeOff size={15} /> : <Eye size={15} />}
                <span className="hidden sm:inline">Striche</span>
              </button>
            ) : undefined
          }
          phase={phase}
          onCheck={() => void handleCheck()}
          onNext={handleNext}
          onRetry={phase === 'feedback' && !lastStepCorrectRef.current ? resetCurrentInput : undefined}
          checkDisabled={checkDisabled}
          nextLabel={
            stage === 'context' && lastStepCorrectRef.current && loop.currentIndex + 1 >= loop.words.length
              ? 'Abschließen'
              : 'Weiter'
          }
          feedback={feedback}
          handedness={settings.handedness}
          palmGuard={palmGuard}
          dockTools={
            <PracticeDockTools
              mode={inputMode}
              onToggleMode={() => {
                setInputMode((m) => (m === 'canvas' ? 'keyboard' : 'canvas'))
                setFeedback(null)
                setManualPending(null)
              }}
              phase={phase}
              strokeCount={strokeCount}
              hasTyped={Boolean(typed.trim())}
              erasing={erasing}
              onToggleErasing={() => setErasing((e) => !e)}
              onUndo={() => canvasRef.current?.undo()}
              onClear={() => {
                if (inputMode === 'canvas') {
                  canvasRef.current?.clear()
                  setStrokeCount(0)
                  setErasing(false)
                } else {
                  setTyped('')
                }
              }}
              strokeWidth={strokeWidth}
              onStrokeWidthChange={(w) => {
                setStrokeWidth(w)
                updateSettings({ strokeWidth: w })
              }}
              allowTemplateToggle={stage === 'intro'}
              showTemplate={showTemplate}
              onToggleTemplate={() => setShowTemplate((t) => !t)}
            />
          }
        >
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {showStrokeHelp && stage === 'intro' && (
              <div className="shrink-0">
                <StrokeOrder text={word.korean} mode={settings.strokeOrderStyle} compact />
              </div>
            )}
            <p className="shrink-0 px-1 text-xs text-label-2">{meta.instruction}</p>
            <div className="min-h-0 flex-1">
              <PracticeInput
                mode={inputMode}
                canvasRef={canvasRef}
                background={settings.canvasBackground}
                templateText={templateForCanvas}
                showTemplate={stage === 'intro' && showTemplate}
                syllableCount={Array.from(word.korean.trim()).length || 2}
                strokeWidth={strokeWidth}
                handedness={settings.handedness}
                penOnly={penOnly}
                onPenOnlyChange={(v) => {
                  setPenOnly(v)
                  updateSettings({ penOnlyMode: v })
                }}
                erasing={erasing}
                onErasingChange={setErasing}
                palmGuard={palmGuard}
                onStrokeCountChange={setStrokeCount}
                typed={typed}
                onTypedChange={setTyped}
                keyboardLayout={settings.keyboardLayout}
                onKeyboardLayoutChange={(l) => updateSettings({ keyboardLayout: l })}
                onEnter={() => void handleCheck()}
                disabled={phase !== 'input'}
                manualTarget={manualPending?.expected ?? null}
                manualGerman={manualPending?.label}
                onManualDecision={(ok) => {
                  setManualPending(null)
                  finalizeStepResult(ok)
                }}
              />
            </div>
          </div>
        </ExerciseShell>
      </>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <PageHeader
        title="Neue Wörter lernen"
        subtitle="3-Stufen-Mikroschleife: Vorlage → Verdeckter Abruf → Kontext-Lückensatz"
        right={
          <Button variant="secondary" onClick={onExit}>
            <ArrowLeft size={16} />
            <span>Zurück</span>
          </Button>
        }
      />

      <Card className="space-y-4">
        <FolderFilter
          selection={selection}
          onChange={setSelection}
          words={words}
          folders={folders}
          reviewLog={reviewLog}
        />

        <div className="space-y-2">
          <p className="px-1 text-xs font-medium text-label-2">Wörter je Runde</p>
          <SegmentedControl<'3' | '5' | '10'>
            label="Anzahl neuer Wörter"
            value={batchSize}
            onChange={setBatchSize}
            fullWidth
            options={[
              { value: '3', label: '3 Wörter' },
              { value: '5', label: '5 Wörter' },
              { value: '10', label: '10 Wörter' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-xs text-label-2">
          <span>
            Verfügbare neue Wörter:{' '}
            <strong className="tabular-nums text-label">{previewSession.newCount}</strong>
          </span>
          <Badge tone="accent">Erst nach Stufe 3 im FSRS</Badge>
        </div>

        {previewSession.picks.length > 0 ? (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => startSession(previewSession.picks.map((p) => p.word))}
          >
            <GraduationCap size={18} />
            <span>
              Lernen starten ({previewSession.picks.length}{' '}
              {previewSession.picks.length === 1 ? 'Wort' : 'Wörter'})
            </span>
          </Button>
        ) : (
          <EmptyState
            icon={<Sparkles size={24} />}
            title="Keine neuen Wörter offen"
            description="Alle Wörter in dieser Auswahl wurden bereits eingeführt. Wähle einen anderen Ordner oder füge neue Wörter hinzu."
            action={
              previewSession.totalPool > 0 ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    const fallback = buildVocabSession(words, folders, {
                      selection,
                      mode: 'all',
                      limit: Number(batchSize),
                      weakIds: weak,
                    })
                    startSession(fallback.picks.map((p) => p.word))
                  }}
                >
                  <BookOpen size={16} />
                  <span>Trotzdem {Math.min(Number(batchSize), previewSession.totalPool)} Wörter durchgehen</span>
                </Button>
              ) : undefined
            }
          />
        )}
      </Card>
    </div>
  )
}
