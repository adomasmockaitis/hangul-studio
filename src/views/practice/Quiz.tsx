import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Play, Shuffle, Sparkles } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Badge, Button, Card, EmptyState, PageHeader, SegmentedControl, Toggle } from '../../components/ui'
import { useActiveTest } from '../../lib/activeTest'
import { aiRouter } from '../../lib/aiRouter'
import { fastLimit, type Dir } from '../../lib/fsrs'
import { checkHandwriting } from '../../lib/handwritingCheck'
import { normalizeKorean } from '../../lib/hangul'
import { createPalmGuard } from '../../lib/palmGuard'
import { SMART, type Selection } from '../../lib/selection'
import { playSound } from '../../lib/sounds'
import { prepareUpcomingWords, speak, stopSpeech } from '../../lib/speech'
import { currentStreak, weakWordIds } from '../../lib/srs'
import { buildContrastCards, CONFUSABLE_GROUPS, type ContrastCard } from '../../lib/vocab/confusables'
import {
  matchesContextAnswer,
  recordSentenceHistory,
  resolveContextSentence,
  type ContextSentence,
} from '../../lib/vocab/contextSentence'
import {
  buildGermanChoices,
  buildVocabSession,
  gradeVocabAnswer,
  matchesGerman,
  type InputKind,
} from '../../lib/vocab/session'
import { useApp } from '../../store'
import type { WordItem } from '../../types'
import { AudioControls } from './AudioControls'
import { FolderFilter } from './FolderFilter'
import { PracticeDone, type PracticeDoneItem } from './PracticeDone'
import { PracticeDockTools, PracticeInput, type PracticeInputMode } from './PracticeInput'

export type QuizMode = 'de-ko' | 'ko-de' | 'mixed' | 'review' | 'confusables'

export interface QuizProps {
  onExit: () => void
  initialSelection?: Selection
  initialMode?: QuizMode
  autoStart?: boolean
  /** Gesehen-Regel: Sprung zu „Neue Wörter lernen“, wenn noch nichts gelernt ist */
  onLearnNew?: () => void
}

type QuizItem =
  | {
      kind: 'word'
      id: string
      word: WordItem
      dir: Dir
      choices?: string[]
    }
  | {
      kind: 'confusable'
      id: string
      card: ContrastCard
    }

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function Quiz({
  onExit,
  onLearnNew,
  initialSelection = SMART,
  initialMode = 'mixed',
  autoStart = false,
}: QuizProps) {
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
  const [mode, setMode] = useState<QuizMode>(initialMode)
  const [contextMode, setContextMode] = useState(false)
  const [koDeInputKind, setKoDeInputKind] = useState<'choice' | 'type'>('choice')
  const [limit, setLimit] = useState<'10' | '20' | 'all'>('10')

  const [items, setItems] = useState<QuizItem[] | null>(null)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [results, setResults] = useState<PracticeDoneItem[]>([])
  const [finished, setFinished] = useState(false)

  // Eingabe-Zustände
  const [koInputMode, setKoInputMode] = useState<PracticeInputMode>('canvas')
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [penOnly, setPenOnly] = useState(settings.penOnlyMode)
  const [strokeWidth, setStrokeWidth] = useState(settings.strokeWidth)
  const [typedKo, setTypedKo] = useState('')
  const [typedDe, setTypedDe] = useState('')
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [manualPending, setManualPending] = useState<{ expected: string; label: string } | null>(null)

  const [contextSentence, setContextSentence] = useState<ContextSentence | null>(null)
  const [contextLoading, setContextLoading] = useState(false)

  const shownAtRef = useRef(Date.now())
  const autoStartedRef = useRef(false)

  const sessionPreview = useMemo(() => {
    const maxCount = limit === 'all' ? 100 : Number(limit)
    const dir: Dir | 'both' =
      mode === 'de-ko' ? 'deko' : mode === 'ko-de' ? 'kode' : 'both'
    return buildVocabSession(words, folders, {
      selection,
      mode: mode === 'review' ? 'due' : 'mixed',
      dir,
      limit: maxCount,
      weakIds: weak,
    })
  }, [words, folders, selection, mode, limit, weak])

  const buildItems = useCallback(
    (targetMode: QuizMode): QuizItem[] => {
      const maxCount = limit === 'all' ? 100 : Number(limit)

      if (targetMode === 'confusables') {
        const cards = buildContrastCards(CONFUSABLE_GROUPS, { words, shuffle: true })
        return cards.slice(0, maxCount).map((card) => ({
          kind: 'confusable',
          id: card.id,
          card,
        }))
      }

      const dir: Dir | 'both' =
        targetMode === 'de-ko' ? 'deko' : targetMode === 'ko-de' ? 'kode' : 'both'
      let session = buildVocabSession(words, folders, {
        selection,
        mode: targetMode === 'review' ? 'due' : 'mixed',
        dir,
        limit: maxCount,
        weakIds: weak,
      })

      if (!session.picks.length) {
        session = buildVocabSession(words, folders, {
          selection,
          mode: 'all',
          dir,
          limit: maxCount,
          weakIds: weak,
        })
      }

      return shuffle(session.picks).map((p, idx) => ({
        kind: 'word',
        id: `${p.word.id}-${idx}`,
        word: p.word,
        dir: p.dir,
        choices: p.dir === 'kode' ? buildGermanChoices(p.word, words, 4) : undefined,
      }))
    },
    [folders, limit, selection, weak, words],
  )

  const resetInputs = useCallback(() => {
    canvasRef.current?.clear()
    setStrokeCount(0)
    setErasing(false)
    setTypedKo('')
    setTypedDe('')
    setSelectedChoice(null)
    setManualPending(null)
    setFeedback(null)
    setPhase('input')
    shownAtRef.current = Date.now()
  }, [])

  const startQuiz = useCallback(
    (customItems?: QuizItem[]) => {
      const next = customItems ?? buildItems(mode)
      if (!next.length) return
      const upcomingWords = next
        .filter((it): it is Extract<QuizItem, { kind: 'word' }> => it.kind === 'word')
        .map((it) => it.word)
      prepareUpcomingWords(upcomingWords)
      setItems(next)
      setIndex(0)
      setResults([])
      setFinished(false)
      resetInputs()
    },
    [buildItems, mode, resetInputs],
  )

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return
    autoStartedRef.current = true
    const built = buildItems(initialMode)
    if (built.length) startQuiz(built)
  }, [autoStart, buildItems, initialMode, startQuiz])

  useEffect(() => () => stopSpeech(), [])

  const running = Boolean(items && !finished && index < items.length)
  useActiveTest(running, 'Vokabel-Quiz', () => {
    stopSpeech()
    setItems(null)
    setFinished(false)
  })

  const currentItem = items && !finished ? items[index] : undefined

  // Kontextsatz laden bzw. Audio bei KO→DE abspielen
  useEffect(() => {
    if (!currentItem) return
    setContextSentence(null)

    if (currentItem.kind === 'word') {
      if (currentItem.dir === 'kode' && settings.autoSpeak) {
        speak(currentItem.word.korean)
      }
      if (contextMode && currentItem.dir === 'deko') {
        let active = true
        setContextLoading(true)
        void resolveContextSentence(currentItem.word, {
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentItem?.id, contextMode])

  const recordItemOutcome = useCallback(
    (
      item: QuizItem,
      correct: boolean,
      inputKind: InputKind,
      opts: {
        read?: string
        help?: boolean
        uncertain?: boolean
        tip?: string
        note?: string
      } = {},
    ) => {
      const elapsed = Date.now() - shownAtRef.current
      playSound(correct ? 'success' : 'error')

      if (item.kind === 'confusable') {
        const { card } = item
        if (card.word) {
          const grade = gradeVocabAnswer({
            correct,
            ms: elapsed,
            fastMs: fastLimit(inputKind === 'choice' ? 'type' : 'write', card.entry.answerKo),
            inputKind,
            help: opts.help,
            uncertain: opts.uncertain,
          })
          recordReview(card.word.id, correct, { dir: 'deko', grade })
        }

        setResults((prev) => [
          ...prev,
          {
            id: item.id,
            korean: card.entry.korean,
            german: `${card.entry.german} (${card.entry.answerKo})`,
            correct,
            note: card.groupTitle,
          },
        ])

        setFeedback({
          tone: correct ? 'success' : 'danger',
          title: correct ? 'Richtig unterschieden!' : `Richtig wäre: ${card.entry.answerKo} (${card.entry.korean})`,
          summary: card.rule,
          detailsLabel: 'Merkhilfe & Beispiel',
          details: (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-separator bg-surface-2 p-3">
                <p className="font-ko text-base font-semibold text-label">{card.entry.exampleKo}</p>
                <p className="mt-1 text-xs text-label-2">{card.entry.exampleDe}</p>
              </div>
              <ul className="space-y-1.5 text-xs text-label-2">
                {card.options.map((o) => (
                  <li key={o.korean}>
                    <strong className="font-ko text-label">{o.korean}</strong> ({o.german}): {o.hint}
                  </li>
                ))}
              </ul>
            </div>
          ),
        })
        setPhase('feedback')
        return
      }

      const { word, dir } = item
      const targetText = dir === 'deko' ? word.korean : word.german
      const grade = gradeVocabAnswer({
        correct,
        ms: elapsed,
        fastMs: fastLimit(inputKind === 'write' ? 'write' : 'type', targetText),
        inputKind,
        help: opts.help,
        uncertain: opts.uncertain,
      })

      recordReview(word.id, correct, { dir, grade })

      if (contextMode && dir === 'deko' && contextSentence) {
        updateSentenceHistory((h) =>
          recordSentenceHistory(h, contextSentence.historyKey, { correct }),
        )
      }

      if (dir === 'deko' || correct) {
        speak(contextMode && contextSentence ? contextSentence.ko : word.korean)
      }

      const expectedSolution =
        dir === 'deko'
          ? contextMode && contextSentence
            ? contextSentence.answer
            : word.korean
          : word.german

      setResults((prev) => [
        ...prev,
        {
          id: item.id,
          korean: word.korean,
          german: word.german,
          correct,
          note: inputKind === 'choice' ? 'Auswahl (max. Gut)' : undefined,
        },
      ])

      setFeedback({
        tone: correct ? 'success' : 'danger',
        title: correct ? 'Richtig!' : 'Nicht ganz',
        summary: correct
          ? opts.tip ?? `${word.korean} – ${word.german}`
          : `${opts.read ? `Deine Antwort: „${opts.read}“ · ` : ''}Lösung: „${expectedSolution}“ (${word.german})`,
        detailsLabel: dir === 'deko' ? 'Strichfolge & Details' : 'Details',
        details: (
          <div className="space-y-3">
            {contextSentence && (
              <div className="rounded-xl border border-separator bg-surface-2 p-3">
                <p className="font-ko text-base font-semibold text-label">{contextSentence.ko}</p>
                <p className="mt-1 text-xs text-label-2">{contextSentence.de}</p>
              </div>
            )}
            {opts.note && <p className="text-xs text-label-2">{opts.note}</p>}
            {dir === 'deko' && (
              <StrokeOrder text={expectedSolution} mode={settings.strokeOrderStyle} embedded />
            )}
          </div>
        ),
      })
      setPhase('feedback')
    },
    [contextMode, contextSentence, recordReview, settings.strokeOrderStyle, updateSentenceHistory],
  )

  const handleCheck = async () => {
    if (!currentItem || phase !== 'input') return

    if (currentItem.kind === 'confusable') {
      // Confusable nutzt primär Auswahl-Buttons in Zone 2
      return
    }

    const { word, dir } = currentItem
    if (dir === 'kode') {
      if (koDeInputKind === 'choice') return
      const val = typedDe.trim()
      if (!val) return
      recordItemOutcome(currentItem, matchesGerman(val, word.german), 'type', { read: val })
      return
    }

    // DE → KO
    const expected = contextMode && contextSentence ? contextSentence.answer : word.korean
    if (koInputMode === 'keyboard') {
      const val = typedKo.trim()
      if (!val) return
      const ok =
        contextMode && contextSentence
          ? matchesContextAnswer(val, contextSentence, word)
          : normalizeKorean(val) === normalizeKorean(word.korean)
      recordItemOutcome(currentItem, ok, 'type', { read: val })
      return
    }

    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) {
      setFeedback({
        tone: 'warning',
        title: 'Noch nichts geschrieben',
        summary: 'Schreibe ins Zeichenfeld oder schalte im Dock auf die 2-Set-Tastatur um.',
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
        label: contextMode && contextSentence ? contextSentence.de : word.german,
      })
      setPhase('input')
      return
    }

    const ok =
      res.ok ||
      (contextMode && contextSentence
        ? matchesContextAnswer(res.read, contextSentence, word)
        : false)

    recordItemOutcome(currentItem, ok, 'write', {
      read: res.read,
      uncertain: res.uncertain,
      tip: res.tip,
      note: res.note,
    })
  }

  const handleNext = () => {
    if (!items) return
    if (index + 1 >= items.length) {
      setFinished(true)
      return
    }
    setIndex((i) => i + 1)
    resetInputs()
  }

  if (finished && items) {
    const { days } = currentStreak(activity)
    const wrongIds = new Set(results.filter((r) => !r.correct).map((r) => r.id))
    const wrongItems = items.filter((it) => wrongIds.has(it.id))

    return (
      <PracticeDone
        title={mode === 'confusables' ? 'Kontrast-Quiz beendet' : 'Quiz abgeschlossen!'}
        correctCount={results.filter((r) => r.correct).length}
        totalCount={results.length}
        streakDays={days}
        items={results}
        onRetryWrong={wrongItems.length ? () => startQuiz(wrongItems) : undefined}
        onRepeat={() => startQuiz()}
        onExit={onExit}
      />
    )
  }

  if (items && currentItem) {
    const progress = (index + (phase === 'feedback' ? 1 : 0)) / items.length

    if (currentItem.kind === 'confusable') {
      const { card } = currentItem
      return (
        <ExerciseShell
          className="fixed inset-0 z-[45]"
          progress={progress}
          progressLabel={`${index + 1} / ${items.length}`}
          onClose={() => {
            stopSpeech()
            setItems(null)
            if (autoStart) onExit()
          }}
          prompt={`Verwechslungs-Paar · ${card.groupTitle}`}
          target={<span className="font-ko">{card.entry.clozeKo}</span>}
          headerRight={<Badge tone="accent">Antippen max. Gut</Badge>}
          phase={phase}
          onCheck={() => {}}
          onNext={handleNext}
          checkDisabled
          nextLabel={index + 1 >= items.length ? 'Auswertung' : 'Weiter'}
          feedback={feedback}
          handedness={settings.handedness}
          palmGuard={palmGuard}
        >
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-3">
            <p className="text-center text-sm text-label-2">{card.entry.exampleDe}</p>
            <div className="mx-auto grid w-full max-w-lg gap-2 sm:grid-cols-2">
              {card.options.map((opt) => {
                const picked = selectedChoice === opt.korean
                const isRight = opt.korean === card.entry.korean
                const cls =
                  phase === 'input'
                    ? 'border-separator bg-surface text-label hover:bg-fill-4'
                    : isRight
                      ? 'border-success bg-success/15 text-label'
                      : picked
                        ? 'border-danger bg-danger/15 text-label'
                        : 'border-separator bg-surface text-label opacity-45'

                return (
                  <button
                    key={opt.korean}
                    type="button"
                    disabled={phase !== 'input'}
                    onClick={() => {
                      if (phase !== 'input') return
                      setSelectedChoice(opt.korean)
                      recordItemOutcome(currentItem, isRight, 'choice', { read: opt.korean })
                    }}
                    className={`flex min-h-16 flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${cls}`}
                  >
                    <span className="font-ko text-xl font-bold">{opt.answerKo}</span>
                    <span className="text-xs text-label-2">
                      {opt.korean} · {opt.german}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </ExerciseShell>
      )
    }

    const { word, dir } = currentItem

    if (dir === 'kode') {
      const isChoice = koDeInputKind === 'choice' && (currentItem.choices?.length ?? 0) >= 2
      return (
        <ExerciseShell
          className="fixed inset-0 z-[45]"
          progress={progress}
          progressLabel={`${index + 1} / ${items.length}`}
          onClose={() => {
            stopSpeech()
            setItems(null)
            if (autoStart) onExit()
          }}
          prompt="Koreanisch → Deutsch · Was bedeutet das?"
          target={<span className="font-ko">{word.korean}</span>}
          audio={<AudioControls text={word.korean} compact />}
          headerRight={isChoice ? <Badge tone="neutral">Auswahl (max. Gut)</Badge> : undefined}
          phase={phase}
          onCheck={() => void handleCheck()}
          onNext={handleNext}
          checkDisabled={isChoice ? true : !typedDe.trim()}
          nextLabel={index + 1 >= items.length ? 'Auswertung' : 'Weiter'}
          feedback={feedback}
          handedness={settings.handedness}
          palmGuard={palmGuard}
          dockTools={
            <Button
              variant="secondary"
              size="sm"
              disabled={phase !== 'input'}
              onClick={() => setKoDeInputKind((k) => (k === 'choice' ? 'type' : 'choice'))}
            >
              {isChoice ? 'Lieber tippen' : 'Auswahl zeigen'}
            </Button>
          }
        >
          {isChoice ? (
            <div className="flex min-h-0 flex-1 flex-col justify-center">
              <div className="mx-auto grid w-full max-w-lg gap-2.5">
                {currentItem.choices!.map((option) => {
                  const picked = selectedChoice === option
                  const isRight = option === word.german.trim()
                  const cls =
                    phase === 'input'
                      ? 'border-separator bg-surface text-label hover:bg-fill-4'
                      : isRight
                        ? 'border-success bg-success/15 text-label'
                        : picked
                          ? 'border-danger bg-danger/15 text-label'
                          : 'border-separator bg-surface text-label opacity-45'

                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={phase !== 'input'}
                      onClick={() => {
                        if (phase !== 'input') return
                        setSelectedChoice(option)
                        recordItemOutcome(currentItem, isRight, 'choice', { read: option })
                      }}
                      className={`flex min-h-13 items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-base font-medium transition active:scale-[0.99] ${cls}`}
                    >
                      <span>{option}</span>
                      {phase !== 'input' && isRight && <Check size={18} className="shrink-0 text-success" />}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-center">
              <div className="mx-auto w-full max-w-md space-y-2">
                <label htmlFor="quiz-de-input" className="block text-center text-xs text-label-2">
                  Deutsche Bedeutung eintippen
                </label>
                <input
                  id="quiz-de-input"
                  type="text"
                  autoFocus
                  disabled={phase !== 'input'}
                  value={typedDe}
                  onChange={(e) => setTypedDe(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      if (phase === 'input') void handleCheck()
                      else if (phase === 'feedback') handleNext()
                    }
                  }}
                  placeholder="Bedeutung auf Deutsch…"
                  className="input !min-h-14 text-center !text-xl"
                />
              </div>
            </div>
          )}
        </ExerciseShell>
      )
    }

    // DE → KO (Schreiben / Tippen, optional im Kontext-Lückensatz)
    const promptText =
      contextMode && contextSentence
        ? `Kontext-Modus · ${contextSentence.de}`
        : contextMode && contextLoading
          ? 'Kontext-Modus · Lade Satz…'
          : 'Deutsch → Koreanisch · Schreibe oder tippe'

    const targetNode =
      contextMode && contextSentence ? (
        <span className="font-ko">{contextSentence.clozeKo}</span>
      ) : (
        word.german
      )

    const checkDisabled =
      Boolean(manualPending) ||
      (contextMode && contextLoading) ||
      (koInputMode === 'keyboard' ? !typedKo.trim() : strokeCount === 0)

    return (
      <ExerciseShell
        className="fixed inset-0 z-[45]"
        progress={progress}
        progressLabel={`${index + 1} / ${items.length}`}
        onClose={() => {
          stopSpeech()
          setItems(null)
          if (autoStart) onExit()
        }}
        prompt={promptText}
        target={targetNode}
        headerRight={contextMode ? <Badge tone="accent">Kontext</Badge> : undefined}
        phase={phase}
        onCheck={() => void handleCheck()}
        onNext={handleNext}
        checkDisabled={checkDisabled}
        nextLabel={index + 1 >= items.length ? 'Auswertung' : 'Weiter'}
        feedback={feedback}
        handedness={settings.handedness}
        palmGuard={palmGuard}
        dockTools={
          <PracticeDockTools
            mode={koInputMode}
            onToggleMode={() => {
              setKoInputMode((m) => (m === 'canvas' ? 'keyboard' : 'canvas'))
              setFeedback(null)
              setManualPending(null)
            }}
            phase={phase}
            strokeCount={strokeCount}
            hasTyped={Boolean(typedKo.trim())}
            erasing={erasing}
            onToggleErasing={() => setErasing((e) => !e)}
            onUndo={() => canvasRef.current?.undo()}
            onClear={() => {
              if (koInputMode === 'canvas') {
                canvasRef.current?.clear()
                setStrokeCount(0)
                setErasing(false)
              } else {
                setTypedKo('')
              }
            }}
            strokeWidth={strokeWidth}
            onStrokeWidthChange={(w) => {
              setStrokeWidth(w)
              updateSettings({ strokeWidth: w })
            }}
          />
        }
      >
        <PracticeInput
          mode={koInputMode}
          canvasRef={canvasRef}
          background={settings.canvasBackground}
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
          typed={typedKo}
          onTypedChange={setTypedKo}
          keyboardLayout={settings.keyboardLayout}
          onKeyboardLayoutChange={(l) => updateSettings({ keyboardLayout: l })}
          onEnter={() => void handleCheck()}
          disabled={phase !== 'input'}
          manualTarget={manualPending?.expected ?? null}
          manualGerman={manualPending?.label}
          onManualDecision={(ok) => {
            const expectedWord = manualPending?.expected ?? word.korean
            setManualPending(null)
            recordItemOutcome(currentItem, ok, 'write', { read: expectedWord })
          }}
        />
      </ExerciseShell>
    )
  }

  const readyCount =
    mode === 'confusables'
      ? buildContrastCards(CONFUSABLE_GROUPS, { words }).length
      : sessionPreview.picks.length || sessionPreview.totalPool

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <PageHeader
        title="Vokabel-Quiz"
        subtitle="DE→KO schreiben/tippen, KO→DE Auswahl, Kontext-Modus & Verwechslungs-Paare"
        right={
          <Button variant="secondary" onClick={onExit}>
            <ArrowLeft size={16} />
            <span>Zurück</span>
          </Button>
        }
      />

      <Card className="space-y-5">
        {mode !== 'confusables' && (
          <FolderFilter
            selection={selection}
            onChange={setSelection}
            words={words}
            folders={folders}
            reviewLog={reviewLog}
          />
        )}

        <div className="space-y-2">
          <p className="px-1 text-xs font-medium text-label-2">Modus</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                { id: 'mixed', label: 'Gemischt (FSRS)', desc: 'Dringendere Richtung je Wort' },
                { id: 'de-ko', label: 'DE → KO', desc: 'Aktiv schreiben oder tippen (bis Leicht)' },
                { id: 'ko-de', label: 'KO → DE', desc: 'Multiple Choice (max. Gut) oder tippen' },
                { id: 'confusables', label: 'Verwechslungs-Paare', desc: 'Kontrast-Karten (SPEC 4.2)' },
              ] as const
            ).map((opt) => {
              const active = mode === opt.id || (mode === 'review' && opt.id === 'mixed')
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  aria-pressed={active}
                  className={`rounded-2xl border p-3 text-left transition ${
                    active
                      ? 'border-accent bg-accent-soft text-label'
                      : 'border-separator bg-surface hover:bg-fill-4'
                  }`}
                >
                  <p className="text-sm font-semibold">{opt.label}</p>
                  <p className="mt-0.5 text-xs text-label-2">{opt.desc}</p>
                </button>
              )
            })}
          </div>
        </div>

        {mode !== 'confusables' && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-separator bg-surface-2 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-label">Kontext-Modus</p>
              <p className="text-xs text-label-2">
                Vokabel im Beispiel- oder Lückensatz statt isoliert abfragen
              </p>
            </div>
            <Toggle checked={contextMode} onChange={setContextMode} label="Kontext-Modus" />
          </div>
        )}

        {(mode === 'ko-de' || mode === 'mixed' || mode === 'review') && (
          <div className="space-y-2">
            <p className="px-1 text-xs font-medium text-label-2">Antwortart bei KO → DE</p>
            <SegmentedControl<'choice' | 'type'>
              label="Antwortart KO zu DE"
              value={koDeInputKind}
              onChange={setKoDeInputKind}
              fullWidth
              options={[
                { value: 'choice', label: 'Auswahl (max. Gut)' },
                { value: 'type', label: 'Eintippen (bis Leicht)' },
              ]}
            />
          </div>
        )}

        <div className="space-y-2">
          <p className="px-1 text-xs font-medium text-label-2">Umfang</p>
          <SegmentedControl<'10' | '20' | 'all'>
            label="Fragenanzahl"
            value={limit}
            onChange={setLimit}
            fullWidth
            options={[
              { value: '10', label: '10 Karten' },
              { value: '20', label: '20 Karten' },
              { value: 'all', label: 'Alle' },
            ]}
          />
        </div>

        {readyCount > 0 ? (
          <Button variant="primary" size="lg" fullWidth onClick={() => startQuiz()}>
            {mode === 'confusables' ? <Shuffle size={18} /> : <Play size={18} />}
            <span>
              Quiz starten ({Math.min(limit === 'all' ? readyCount : Number(limit), readyCount)}{' '}
              Karten)
            </span>
          </Button>
        ) : (
          <EmptyState
            icon={<Sparkles size={24} />}
            title="Noch keine gelernten Wörter"
            description="Abgefragt werden nur Wörter, die du schon einmal gelernt hast. Lerne zuerst ein paar neue Wörter oder wähle einen anderen Ordner."
            action={onLearnNew ? <Button onClick={onLearnNew}>Neue Wörter lernen</Button> : undefined}
          />
        )}
      </Card>
    </div>
  )
}
