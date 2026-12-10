import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Ear, Play } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Button, Card, EmptyState, PageHeader, SegmentedControl } from '../../components/ui'
import { useActiveTest } from '../../lib/activeTest'
import { fastLimit } from '../../lib/fsrs'
import { checkHandwriting } from '../../lib/handwritingCheck'
import { normalizeKorean } from '../../lib/hangul'
import { createPalmGuard } from '../../lib/palmGuard'
import { SMART, type Selection } from '../../lib/selection'
import { playSound } from '../../lib/sounds'
import { prepareUpcomingWords, speak, stopSpeech } from '../../lib/speech'
import { currentStreak, weakWordIds } from '../../lib/srs'
import { buildVocabSession, gradeVocabAnswer, type InputKind } from '../../lib/vocab/session'
import { useApp } from '../../store'
import type { WordItem } from '../../types'
import { AudioControls } from './AudioControls'
import { FolderFilter } from './FolderFilter'
import { PracticeDone, type PracticeDoneItem } from './PracticeDone'
import { PracticeDockTools, PracticeInput, type PracticeInputMode } from './PracticeInput'

export interface DictationProps {
  onExit: () => void
  initialSelection?: Selection
  autoStart?: boolean
  /** Gesehen-Regel: Sprung zu „Neue Wörter lernen“, wenn noch nichts gelernt ist */
  onLearnNew?: () => void
}

export function Dictation({ onExit, onLearnNew, initialSelection = SMART, autoStart = false }: DictationProps) {
  const { words, folders, settings, updateSettings, activity, reviewLog, recordReview } = useApp()

  const palmGuard = useMemo(() => createPalmGuard(), [])
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const weak = useMemo(() => weakWordIds(reviewLog, words), [reviewLog, words])

  const [selection, setSelection] = useState<Selection>(initialSelection)
  const [limit, setLimit] = useState<'10' | '20' | 'all'>('10')

  const [queue, setQueue] = useState<WordItem[] | null>(null)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [results, setResults] = useState<PracticeDoneItem[]>([])
  const [finished, setFinished] = useState(false)

  const [inputMode, setInputMode] = useState<PracticeInputMode>('canvas')
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [penOnly, setPenOnly] = useState(settings.penOnlyMode)
  const [strokeWidth, setStrokeWidth] = useState(settings.strokeWidth)
  const [typed, setTyped] = useState('')
  const [manualPending, setManualPending] = useState<WordItem | null>(null)

  const shownAtRef = useRef(Date.now())
  const autoStartedRef = useRef(false)

  const buildQueue = useCallback((): WordItem[] => {
    const maxCount = limit === 'all' ? 100 : Number(limit)
    let session = buildVocabSession(words, folders, {
      selection,
      mode: 'mixed',
      dir: 'deko',
      limit: maxCount,
      weakIds: weak,
    })
    if (!session.picks.length) {
      session = buildVocabSession(words, folders, {
        selection,
        mode: 'all',
        dir: 'deko',
        limit: maxCount,
        weakIds: weak,
      })
    }
    return session.picks.map((p) => p.word)
  }, [folders, limit, selection, weak, words])

  const resetInputs = useCallback(() => {
    canvasRef.current?.clear()
    setStrokeCount(0)
    setErasing(false)
    setTyped('')
    setManualPending(null)
    setFeedback(null)
    setPhase('input')
    shownAtRef.current = Date.now()
  }, [])

  const startDictation = useCallback(
    (customWords?: WordItem[]) => {
      const list = customWords ?? buildQueue()
      if (!list.length) return
      prepareUpcomingWords(list)
      setQueue(list)
      setIndex(0)
      setResults([])
      setFinished(false)
      resetInputs()
    },
    [buildQueue, resetInputs],
  )

  useEffect(() => {
    if (!autoStart || autoStartedRef.current) return
    autoStartedRef.current = true
    const list = buildQueue()
    if (list.length) startDictation(list)
  }, [autoStart, buildQueue, startDictation])

  useEffect(() => () => stopSpeech(), [])

  const running = Boolean(queue && !finished && index < queue.length)
  useActiveTest(running, 'Hör-Diktat', () => {
    stopSpeech()
    setQueue(null)
    setFinished(false)
  })

  const currentWord = queue && !finished ? queue[index] : undefined

  useEffect(() => {
    if (!currentWord) return
    speak(currentWord.korean)
    if (queue) prepareUpcomingWords(queue.slice(index, index + 4))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWord?.id, index])

  const recordOutcome = useCallback(
    (
      word: WordItem,
      correct: boolean,
      inputKind: InputKind,
      opts: { read?: string; uncertain?: boolean; tip?: string; note?: string } = {},
    ) => {
      const elapsed = Date.now() - shownAtRef.current
      playSound(correct ? 'success' : 'error')

      const grade = gradeVocabAnswer({
        correct,
        ms: elapsed,
        fastMs: fastLimit(inputKind === 'write' ? 'write' : 'type', word.korean) + 2000,
        inputKind,
        uncertain: opts.uncertain,
      })

      recordReview(word.id, correct, { dir: 'deko', grade })
      setResults((prev) => [
        ...prev,
        {
          id: word.id,
          korean: word.korean,
          german: word.german,
          correct,
          note: !correct && opts.read ? `Erkannt: ${opts.read}` : undefined,
        },
      ])

      setFeedback({
        tone: correct ? 'success' : 'danger',
        title: correct ? `Richtig! ${word.korean}` : `Lösung: ${word.korean}`,
        summary: correct
          ? opts.tip ?? `Bedeutung: ${word.german}`
          : `${opts.read ? `Erkannt: „${opts.read}“ · ` : ''}Bedeutung: ${word.german}`,
        detailsLabel: 'Strichfolge',
        details: (
          <div className="space-y-3">
            {opts.note && <p className="text-xs text-label-2">{opts.note}</p>}
            <StrokeOrder text={word.korean} mode={settings.strokeOrderStyle} embedded />
          </div>
        ),
      })
      setPhase('feedback')
    },
    [recordReview, settings.strokeOrderStyle],
  )

  const handleCheck = async () => {
    if (!currentWord || phase !== 'input') return

    if (inputMode === 'keyboard') {
      const val = typed.trim()
      if (!val) return
      const ok = normalizeKorean(val) === normalizeKorean(currentWord.korean)
      recordOutcome(currentWord, ok, 'type', { read: val })
      return
    }

    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) {
      setFeedback({
        tone: 'warning',
        title: 'Noch nichts geschrieben',
        summary: 'Höre dir das Wort an und schreibe es ins Feld oder nutze die 2-Set-Tastatur.',
      })
      return
    }

    setPhase('checking')
    setFeedback(null)

    const res = await checkHandwriting({
      expected: currentWord.korean,
      strokes,
      pngBase64: () => canvasRef.current?.exportPng() ?? '',
      checkOrder: settings.checkOrder,
      geminiTimeoutSec: settings.geminiTimeoutSec,
      writingTips: settings.writingTips,
      tipThreshold: settings.tipThreshold,
    })

    if (res.method === 'manual') {
      setManualPending(currentWord)
      setPhase('input')
      return
    }

    recordOutcome(currentWord, res.ok, 'write', {
      read: res.read,
      uncertain: res.uncertain,
      tip: res.tip,
      note: res.note,
    })
  }

  const handleNext = () => {
    if (!queue) return
    if (index + 1 >= queue.length) {
      setFinished(true)
      return
    }
    setIndex((i) => i + 1)
    resetInputs()
  }

  if (finished && queue) {
    const { days } = currentStreak(activity)
    const wrongIds = new Set(results.filter((r) => !r.correct).map((r) => r.id))
    const wrongWords = queue.filter((w) => wrongIds.has(w.id))

    return (
      <PracticeDone
        title="Diktat abgeschlossen!"
        correctCount={results.filter((r) => r.correct).length}
        totalCount={results.length}
        streakDays={days}
        items={results}
        onRetryWrong={wrongWords.length ? () => startDictation(wrongWords) : undefined}
        onRepeat={() => startDictation()}
        onExit={onExit}
      />
    )
  }

  if (queue && currentWord) {
    const progress = (index + (phase === 'feedback' ? 1 : 0)) / queue.length
    const checkDisabled =
      Boolean(manualPending) || (inputMode === 'keyboard' ? !typed.trim() : strokeCount === 0)

    return (
      <ExerciseShell
        className="fixed inset-0 z-[45]"
        progress={progress}
        progressLabel={`${index + 1} / ${queue.length}`}
        onClose={() => {
          stopSpeech()
          setQueue(null)
          if (autoStart) onExit()
        }}
        prompt="Hör-Diktat · Höre zu und schreibe das Wort"
        target={phase === 'feedback' ? <span className="font-ko">{currentWord.korean}</span> : 'Zuhören & schreiben'}
        audio={<AudioControls text={currentWord.korean} />}
        phase={phase}
        onCheck={() => void handleCheck()}
        onNext={handleNext}
        checkDisabled={checkDisabled}
        nextLabel={index + 1 >= queue.length ? 'Auswertung' : 'Weiter'}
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
          />
        }
      >
        <PracticeInput
          mode={inputMode}
          canvasRef={canvasRef}
          background={settings.canvasBackground}
          syllableCount={Array.from(currentWord.korean.trim()).length || 2}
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
          manualTarget={manualPending?.korean ?? null}
          manualGerman={manualPending?.german}
          onManualDecision={(ok) => {
            const w = manualPending ?? currentWord
            setManualPending(null)
            recordOutcome(w, ok, 'write', { read: w.korean })
          }}
        />
      </ExerciseShell>
    )
  }

  const previewList = buildQueue()

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <PageHeader
        title="Hör-Diktat"
        subtitle="Koreanisch hören → von Hand oder mit 2-Set-Tastatur aufschreiben"
        right={
          <Button variant="secondary" onClick={onExit}>
            <ArrowLeft size={16} />
            <span>Zurück</span>
          </Button>
        }
      />

      <Card className="space-y-5">
        <FolderFilter
          selection={selection}
          onChange={setSelection}
          words={words}
          folders={folders}
          reviewLog={reviewLog}
        />

        <div className="space-y-2">
          <p className="px-1 text-xs font-medium text-label-2">Umfang</p>
          <SegmentedControl<'10' | '20' | 'all'>
            label="Diktat-Umfang"
            value={limit}
            onChange={setLimit}
            fullWidth
            options={[
              { value: '10', label: '10 Wörter' },
              { value: '20', label: '20 Wörter' },
              { value: 'all', label: 'Alle' },
            ]}
          />
        </div>

        {previewList.length > 0 ? (
          <Button variant="primary" size="lg" fullWidth onClick={() => startDictation()}>
            <Play size={18} />
            <span>
              Diktat starten ({previewList.length} {previewList.length === 1 ? 'Wort' : 'Wörter'})
            </span>
          </Button>
        ) : (
          <EmptyState
            icon={<Ear size={24} />}
            title="Noch keine gelernten Wörter"
            description="Diktiert werden nur Wörter, die du schon einmal gelernt hast. Lerne zuerst ein paar neue Wörter oder wähle einen anderen Ordner."
            action={onLearnNew ? <Button onClick={onLearnNew}>Neue Wörter lernen</Button> : undefined}
          />
        )}
      </Card>
    </div>
  )
}
