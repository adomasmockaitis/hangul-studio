import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ListChecks, RotateCcw, Snail, Volume2, X } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { Badge, Button, Card, EmptyState, PageHeader } from '../../components/ui'
import {
  ERROR_SPOTTING_ITEMS,
  type ErrorSpottingItem,
  type ErrorSpottingSet,
} from '../../data/errorSpotting'
import { recordGrammarSetResult } from '../../lib/grammar/drills'
import { createRng, recordSentenceOutcome } from '../../lib/grammar/templateEngine'
import { sameSentence } from '../../lib/ink'
import { isOnCooldown } from '../../lib/mergeV3'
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

export interface ErrorSpottingProps {
  onExit: () => void
  initialSet?: ErrorSpottingSet | 'ALL'
  count?: number
}

type CorrectionMethod = GrammarInputMode | 'choice'

function pickErrorItems(
  setFilter: ErrorSpottingSet | 'ALL',
  count: number,
  seed: number,
  history: Record<string, { seen: number; correct?: number }>,
): ErrorSpottingItem[] {
  const rng = createRng(seed)
  const base =
    setFilter === 'ALL'
      ? [...ERROR_SPOTTING_ITEMS]
      : ERROR_SPOTTING_ITEMS.filter((i) => i.set === setFilter)

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }

  const now = Date.now()
  const fresh = shuffle(base.filter((i) => !isOnCooldown(history, i.id, now)))
  const stale = shuffle(base.filter((i) => isOnCooldown(history, i.id, now)))
  return [...fresh, ...stale].slice(0, Math.min(count, base.length))
}

function buildCorrectionChoices(item: ErrorSpottingItem, seed: number): string[] {
  const rng = createRng(seed + item.id.length * 31)
  const wrongToken = item.tokens[item.errorIndex]
  const cands = new Set<string>([item.correction])

  // Plausible Alternativen aus demselben Set / demselben Wortstamm sammeln
  for (const other of ERROR_SPOTTING_ITEMS) {
    if (cands.size >= 4) break
    if (other.set === item.set && other.correction !== item.correction) {
      cands.add(other.correction)
    }
  }
  if (wrongToken && wrongToken !== item.correction && cands.size < 4) {
    cands.add(wrongToken)
  }

  const list = [...cands].slice(0, 4)
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function ErrorSpotting({ onExit, initialSet = 'ALL', count = 10 }: ErrorSpottingProps) {
  const { settings, updateSettings, sentenceHistory, updateSentenceHistory } = useApp()

  const [seed, setSeed] = useState(() => Date.now())
  const [items, setItems] = useState<ErrorSpottingItem[]>(() =>
    pickErrorItems(initialSet, count, seed, sentenceHistory),
  )
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [selectedTokenIndex, setSelectedTokenIndex] = useState<number | null>(null)
  const [method, setMethod] = useState<CorrectionMethod>('write')
  const [textValue, setTextValue] = useState('')
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [manualPending, setManualPending] = useState(false)
  const [results, setResults] = useState<{ id: string; ok: boolean }[]>([])

  const canvasRef = useRef<HangulCanvasHandle | null>(null)
  const palmGuard = useMemo(() => createPalmGuard(), [])

  const current = items[index] as ErrorSpottingItem | undefined
  const finished = index >= items.length

  const choiceOptions = useMemo(
    () => (current ? buildCorrectionChoices(current, seed + index) : []),
    [current, index, seed],
  )

  useEffect(() => {
    const upcoming = items.slice(index, index + 3).map((i) => i.koKorrekt)
    if (upcoming.length) void prepareRound(upcoming, [], 1500)
    return () => {
      stopSpeech()
    }
  }, [index, items])

  const resetInputs = () => {
    setSelectedTokenIndex(null)
    setTextValue('')
    setSelectedChoice(null)
    setStrokeCount(0)
    setErasing(false)
    setFeedback(null)
    setManualPending(false)
    canvasRef.current?.clear()
    setPhase('input')
  }

  const startNewRound = () => {
    const nextSeed = seed + 137
    setSeed(nextSeed)
    setItems(pickErrorItems(initialSet, count, nextSeed, sentenceHistory))
    setIndex(0)
    setResults([])
    resetInputs()
  }

  const saveOutcome = (item: ErrorSpottingItem, ok: boolean) => {
    setResults((prev) => [...prev, { id: item.id, ok }])
    updateSentenceHistory((h) => recordSentenceOutcome(h, item.id, ok))
    recordGrammarSetResult(item.set, ok)
  }

  const showResultFeedback = (item: ErrorSpottingItem, ok: boolean, tokenOk: boolean, corrOk: boolean) => {
    playSound(ok ? 'success' : 'error')
    if (ok && settings.autoSpeak) speakSentence(item.koKorrekt, 'ko')

    const stepLabel: Record<'verb' | 'contrast' | 'batchim', string> = {
      verb: '1. Verb-Check',
      contrast: '2. Kontrast-/Sinn-Check',
      batchim: '3. 받침-Check',
    }

    setFeedback({
      tone: ok ? 'success' : 'danger',
      title: ok
        ? 'Fehler gefunden & korrigiert!'
        : !tokenOk
          ? `Fehlerhaftes Wort: „${item.tokens[item.errorIndex]}“ → „${item.correction}“`
          : `Richtige Korrektur: „${item.correction}“${corrOk ? '' : ''}`,
      summary: item.explanation.map((e) => e.text).slice(0, 1).join(' '),
      details: (
        <div className="space-y-3">
          <div>
            <p lang="ko" className="text-base font-semibold text-label">{item.koKorrekt}</p>
            <p className="text-xs text-label-2">{item.de}</p>
          </div>
          <ul className="space-y-2">
            {item.explanation.map((step) => (
              <li key={step.step} className="rounded-xl border border-separator bg-surface-2 p-2.5 text-xs text-label">
                <span className="font-semibold">{stepLabel[step.step]}: </span>
                <span>{step.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ),
      detailsLabel: '3-Schritte-Erklärung',
    })
  }

  const handleCheck = async (explicitChoice?: string) => {
    if (!current || phase !== 'input' || selectedTokenIndex === null) return

    const tokenOk = selectedTokenIndex === current.errorIndex
    let corrAnswer = ''

    if (explicitChoice !== undefined) {
      corrAnswer = explicitChoice
    } else if (method === 'choice') {
      if (!selectedChoice) return
      corrAnswer = selectedChoice
    } else if (method === 'keyboard') {
      corrAnswer = textValue.trim()
    } else {
      setPhase('checking')
      const rec = await recognizeGrammarCanvas(canvasRef.current, current.correction, settings)
      if (rec.via === 'manual' || !rec.text) {
        setManualPending(true)
        setPhase('feedback')
        setFeedback({
          tone: 'warning',
          title: 'Selbst-Check (Handschrift-Erkennung offline)',
          summary: `Richtiges Wort: ${current.correction} (${current.koKorrekt})`,
          details: (
            <div className="space-y-2">
              <p lang="ko" className="text-base font-semibold text-label">{current.koKorrekt}</p>
              <p className="text-xs text-label-2">{current.explanation.map((e) => e.text).join(' ')}</p>
            </div>
          ),
        })
        return
      }
      corrAnswer = rec.text
    }

    const corrOk = sameSentence(corrAnswer, current.correction)
    const ok = tokenOk && corrOk
    saveOutcome(current, ok)
    showResultFeedback(current, ok, tokenOk, corrOk)
    setPhase('feedback')
  }

  const handleManualGrade = (corrOk: boolean) => {
    if (!current || !manualPending) return
    setManualPending(false)
    const tokenOk = selectedTokenIndex === current.errorIndex
    const ok = tokenOk && corrOk
    saveOutcome(current, ok)
    showResultFeedback(current, ok, tokenOk, corrOk)
  }

  const handleNext = () => {
    if (manualPending) return
    setIndex((i) => i + 1)
    resetInputs()
  }

  const handleSkip = () => {
    if (!current) return
    saveOutcome(current, false)
    setIndex((i) => i + 1)
    resetInputs()
  }

  if (finished) {
    const right = results.filter((r) => r.ok).length
    const total = results.length || items.length
    const pct = total ? Math.round((right / total) * 100) : 0
    return (
      <div className="mx-auto w-full max-w-2xl p-4">
        <PageHeader title="Finde den Fehler!" subtitle="Klausur-Fokus · Fehlerkorrektur" />
        <Card>
          <EmptyState
            badge={<Badge tone={pct >= 75 ? 'success' : 'warning'}>{pct} % richtig</Badge>}
            title={`${right} von ${total} Fehlern korrigiert`}
            description="Jeder erkannte Fehler stärkt deinen Blick für Partikeln, Verneinung und Konjugation."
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

  const checkDisabled =
    selectedTokenIndex === null ||
    (method === 'choice'
      ? !selectedChoice
      : method === 'keyboard'
        ? !textValue.trim()
        : strokeCount === 0)

  return (
    <ExerciseShell
      progress={index / items.length}
      progressLabel={`${index + 1} / ${items.length}`}
      onClose={onExit}
      handedness={settings.handedness}
      palmGuard={palmGuard}
      phase={phase}
      onCheck={() => void handleCheck()}
      onNext={handleNext}
      onSkip={phase === 'input' ? handleSkip : undefined}
      onRetry={phase === 'feedback' && !manualPending ? () => resetInputs() : undefined}
      checkDisabled={checkDisabled}
      nextDisabled={manualPending}
      prompt="1. Falsches Wort antippen · 2. Korrigieren"
      target={current.de}
      audio={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={phase !== 'feedback'}
            onClick={() => speakSentence(current.koKorrekt, 'ko')}
            aria-label="Korrekten Satz anhören"
            title="Korrekten Satz anhören"
            className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft disabled:opacity-40"
          >
            <Volume2 size={18} />
          </button>
          <button
            type="button"
            disabled={phase !== 'feedback'}
            onClick={() => speakSlow(current.koKorrekt, 'ko')}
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
        <div className="flex flex-wrap items-center gap-1.5">
          {method !== 'choice' ? (
            <GrammarDockTools
              mode={method}
              onModeChange={(next) => {
                setMethod(next)
                setErasing(false)
              }}
              canvasRef={canvasRef}
              erasing={erasing}
              onErasingChange={setErasing}
              strokeCount={strokeCount}
              disabled={phase !== 'input'}
            />
          ) : null}
          <button
            type="button"
            onClick={() => setMethod((m) => (m === 'choice' ? 'write' : 'choice'))}
            aria-pressed={method === 'choice'}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-3 text-xs font-medium transition active:scale-95 ${
              method === 'choice'
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
            }`}
          >
            <ListChecks size={16} />
            <span>{method === 'choice' ? 'Schreiben' : 'Auswahl'}</span>
          </button>
        </div>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2.5">
        {/* Schritt 1: Wort antippen */}
        <Card className="shrink-0">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Badge tone="accent">Set {current.set}</Badge>
            <span className="text-xs text-label-2">
              {selectedTokenIndex === null
                ? 'Tippe das fehlerhafte Wort an'
                : `Gewählt: „${current.tokens[selectedTokenIndex]}“`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {current.tokens.map((tok, i) => {
              const selected = selectedTokenIndex === i
              const isTrueError = phase === 'feedback' && i === current.errorIndex
              const isFalsePick = phase === 'feedback' && selected && i !== current.errorIndex
              return (
                <button
                  key={`${tok}-${i}`}
                  type="button"
                  lang="ko"
                  disabled={phase !== 'input'}
                  onClick={() => {
                    playSound('tap')
                    setSelectedTokenIndex(i)
                  }}
                  className={`min-h-11 rounded-2xl border px-3.5 py-2 text-lg font-semibold transition active:scale-95 ${
                    isTrueError
                      ? 'border-success bg-success/15 text-success'
                      : isFalsePick
                        ? 'border-danger bg-danger/15 text-danger'
                        : selected
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-separator bg-surface-2 text-label hover:bg-fill-4'
                  }`}
                >
                  {tok}
                </button>
              )
            })}
          </div>
        </Card>

        {manualPending && (
          <Card className="shrink-0 border-warning/40 bg-warning/10">
            <p className="text-sm font-semibold text-label">
              Musterlösung: <span lang="ko" className="text-accent">{current.correction}</span>
            </p>
            <div className="mt-2 flex gap-2">
              <Button variant="primary" size="sm" onClick={() => handleManualGrade(true)}>
                <Check size={16} /> War richtig
              </Button>
              <Button variant="secondary" size="sm" onClick={() => handleManualGrade(false)}>
                <X size={16} /> War falsch
              </Button>
            </div>
          </Card>
        )}

        {/* Schritt 2: Korrektur eingeben oder wählen */}
        {selectedTokenIndex === null ? (
          <Card className="grid min-h-0 flex-1 place-items-center text-center">
            <p className="max-w-xs text-sm text-label-2">
              Tippe oben zuerst das fehlerhafte Wort im koreanischen Satz an. Danach kannst du die Korrektur schreiben, tippen oder wählen.
            </p>
          </Card>
        ) : method === 'choice' ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 content-center gap-2.5">
            {choiceOptions.map((opt) => {
              const chosen = selectedChoice === opt
              const rightOpt = phase === 'feedback' && opt === current.correction
              const wrongChosen = phase === 'feedback' && chosen && opt !== current.correction
              return (
                <button
                  key={opt}
                  type="button"
                  lang="ko"
                  disabled={phase !== 'input'}
                  onClick={() => {
                    setSelectedChoice(opt)
                    void handleCheck(opt)
                  }}
                  className={`flex min-h-14 items-center justify-center rounded-2xl border px-3 py-2.5 text-lg font-bold transition active:scale-[0.97] ${
                    rightOpt
                      ? 'border-success bg-success/15 text-success'
                      : wrongChosen
                        ? 'border-danger bg-danger/15 text-danger'
                        : chosen
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-separator bg-surface text-label hover:bg-fill-4'
                  }`}
                >
                  {opt}
                </button>
              )
            })}
          </div>
        ) : (
          <GrammarInputArea
            mode={method}
            textValue={textValue}
            onTextChange={setTextValue}
            onSubmit={() => void handleCheck()}
            placeholder={`Korrektur für „${current.tokens[selectedTokenIndex]}“…`}
            canvasRef={canvasRef}
            syllableCount={Math.max(2, Array.from(current.correction).length)}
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
