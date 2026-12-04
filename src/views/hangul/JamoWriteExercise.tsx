import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Eraser, Eye, EyeOff, Pencil, RotateCcw, Trash2, Undo2, Volume2 } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import { HangulCanvas, type HangulCanvasHandle } from '../../components/HangulCanvas'
import { StrokeOrder } from '../../components/StrokeOrder'
import { Badge, Button, Card, ProgressRing, Sheet } from '../../components/ui'
import { composeSyllable, isSyllable, normalizeKorean, splitSyllable } from '../../lib/hangul'
import type { JamoEntry } from '../../lib/hangul/curriculum'
import { hangulKey, recordHangulAttempt } from '../../lib/hangul/progress'
import { candidates } from '../../lib/ink'
import { createPalmGuard } from '../../lib/palmGuard'
import { playSound } from '../../lib/sounds'
import { speak, speakSlow, stopSpeech } from '../../lib/speech'
import { JAMO_STROKES } from '../../lib/strokes'
import { useApp } from '../../store'

export interface WriteTarget {
  /** Fortschritts-Schlüssel (z. B. 'jamo:ㄱ' oder 'block:KVK') */
  progressKey: string
  /** Großes Zielzeichen auf dem Canvas / Vorlage */
  char: string
  /** Optionales Zeichen für Strichfolge-Animation (falls char ein Doppel-Jamo ist) */
  strokeChar: string
  /** Titel in Zone 1 */
  title: string
  /** Untertitel / Hinweis in Zone 1 */
  subtitle: string
  /** Vorlese-Text für Audio */
  speakText: string
  /** Optionales einzelnes Jamo, das in erkannten Silben akzeptiert wird */
  focusJamo?: string
}

/** Ermittelt das passende Zeichen für StrokeOrder, damit auch Doppelkonsonanten und zusammengesetzte Vokale animiert werden. */
export function strokeCharForJamo(entry: JamoEntry): string {
  if (JAMO_STROKES[entry.jamo]) return entry.jamo
  if (entry.category === 'double_consonant') {
    return composeSyllable(entry.jamo, 'ㅏ') ?? entry.example.korean[0] ?? entry.jamo
  }
  if (entry.category === 'compound_vowel') {
    return entry.name
  }
  return entry.example.korean[0] ?? entry.jamo
}

/** Erzeugt ein WriteTarget aus einem JamoEntry. */
export function jamoToWriteTarget(entry: JamoEntry): WriteTarget {
  const strokeChar = strokeCharForJamo(entry)
  const speakText =
    entry.category === 'basic_vowel' || entry.category === 'compound_vowel'
      ? entry.name
      : entry.example.korean
  return {
    progressKey: hangulKey('jamo', entry.jamo),
    char: strokeChar,
    strokeChar,
    title: `${entry.jamo} · ${entry.name}`,
    subtitle: `${entry.romanization} — ${entry.example.korean} (${entry.example.german})`,
    speakText,
    focusJamo: entry.jamo,
  }
}

interface JamoWriteExerciseProps {
  targets: readonly WriteTarget[]
  onDone: () => void
  heading?: string
}

/**
 * Schreib-Übung auf HangulCanvas im strikten 100dvh-ExerciseShell.
 * Prüft über ink.ts candidates() mit Selbst-Check-Fallback.
 */
export function JamoWriteExercise({ targets, onDone, heading = 'Schreib-Übung' }: JamoWriteExerciseProps) {
  const { settings, updateSettings, updateHangul } = useApp()
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const palmGuard = useMemo(() => createPalmGuard(), [])

  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [showTemplate, setShowTemplate] = useState(true)
  const [strokeSheetOpen, setStrokeSheetOpen] = useState(false)
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [needsSelfCheck, setNeedsSelfCheck] = useState(false)
  const [recognizedText, setRecognizedText] = useState<string | null>(null)
  const [results, setResults] = useState<Array<{ target: WriteTarget; correct: boolean }>>([])
  const [finished, setFinished] = useState(false)

  const current = targets[index]

  useEffect(() => {
    return () => {
      stopSpeech()
      palmGuard.reset()
    }
  }, [palmGuard])

  const resetForItem = useCallback(() => {
    canvasRef.current?.clear()
    setStrokeCount(0)
    setErasing(false)
    setPhase('input')
    setFeedback(null)
    setNeedsSelfCheck(false)
    setRecognizedText(null)
  }, [])

  const recordOutcome = useCallback(
    (correct: boolean) => {
      if (!current) return
      updateHangul((h) => recordHangulAttempt(h, current.progressKey, correct))
      setResults((prev) => {
        const filtered = prev.filter((r) => r.target.progressKey !== current.progressKey || r.target.char !== current.char)
        return [...filtered, { target: current, correct }]
      })
    },
    [current, updateHangul],
  )

  const handleCheck = useCallback(async () => {
    if (!current || phase !== 'input') return
    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) return

    setPhase('checking')
    setNeedsSelfCheck(false)
    setRecognizedText(null)

    let matched = false
    let bestCand: string | null = null

    try {
      const cands = await candidates(strokes)
      bestCand = cands[0] ?? null
      const normTarget = normalizeKorean(current.char)
      matched = cands.some((c) => {
        const normC = normalizeKorean(c)
        if (normC === normTarget) return true
        if (current.focusJamo && isSyllable(normC[0] ?? '')) {
          return splitSyllable(normC[0]).includes(current.focusJamo)
        }
        return false
      })
    } catch {
      // Offline oder Erkennung nicht erreichbar -> Selbst-Check
    }

    setRecognizedText(bestCand)

    if (matched) {
      playSound('success')
      recordOutcome(true)
      setFeedback({
        tone: 'success',
        title: 'Sauber geschrieben!',
        summary: bestCand ? `Erkannt als „${bestCand}“ – passt zu ${current.title}.` : `Passt zu ${current.title}.`,
        details: <StrokeOrder text={current.strokeChar} mode={settings.strokeOrderStyle} embedded />,
        detailsLabel: 'Strichfolge',
      })
      setPhase('feedback')
      return
    }

    // Selbst-Check-Fallback (insb. für einzelne Jamo oder Offline-Betrieb)
    setNeedsSelfCheck(true)
    setFeedback({
      tone: 'neutral',
      title: 'Kurz selbst vergleichen',
      summary: bestCand
        ? `Erkennung schlug „${bestCand}“ vor. Vergleiche deine Schrift mit „${current.char}“.`
        : `Vergleiche deine Schrift mit der Vorlage „${current.char}“ und bewerte dich selbst.`,
      details: <StrokeOrder text={current.strokeChar} mode={settings.strokeOrderStyle} embedded />,
      detailsLabel: 'Strichfolge',
    })
    setPhase('feedback')
  }, [current, phase, recordOutcome, settings.strokeOrderStyle])

  const handleSelfCheck = (correct: boolean) => {
    if (!current) return
    setNeedsSelfCheck(false)
    recordOutcome(correct)
    if (correct) {
      playSound('success')
      setFeedback({
        tone: 'success',
        title: 'Als richtig verbucht',
        summary: `${current.title} sitzt – weiter so!`,
        details: <StrokeOrder text={current.strokeChar} mode={settings.strokeOrderStyle} embedded />,
        detailsLabel: 'Strichfolge',
      })
    } else {
      playSound('error')
      setFeedback({
        tone: 'warning',
        title: 'Noch einmal üben',
        summary: `Tippe auf „Nochmal“ oder schau dir die Strichfolge für „${current.char}“ an.`,
        details: <StrokeOrder text={current.strokeChar} mode={settings.strokeOrderStyle} embedded />,
        detailsLabel: 'Strichfolge',
      })
    }
  }

  const handleNext = () => {
    if (needsSelfCheck) {
      // Falls Nutzer direkt Weiter tippt, als gesehen/geübt nicht stillschweigend verlieren
      recordOutcome(true)
      setNeedsSelfCheck(false)
    }
    if (index + 1 >= targets.length) {
      playSound('complete')
      setFinished(true)
      return
    }
    setIndex((i) => i + 1)
    resetForItem()
  }

  const handleRetry = () => {
    resetForItem()
  }

  if (finished || !current) {
    const correctCount = results.filter((r) => r.correct).length
    const total = Math.max(1, targets.length)
    const pct = Math.round((correctCount / total) * 100)
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-4">
        <Card className="flex flex-col items-center text-center">
          <ProgressRing value={pct} max={100} size={88} strokeWidth={7} tone={pct >= 75 ? 'success' : 'accent'}>
            {pct}%
          </ProgressRing>
          <h2 className="mt-4 text-xl font-bold text-label">{heading} abgeschlossen</h2>
          <p className="mt-1 text-sm text-label-2">
            {correctCount} von {targets.length} Zeichen sauber geschrieben.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {results.map((r, idx) => (
              <Badge key={`${r.target.progressKey}-${idx}`} tone={r.correct ? 'success' : 'warning'}>
                {r.target.char} {r.correct ? '✓' : '↺'}
              </Badge>
            ))}
          </div>
          <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setIndex(0)
                setResults([])
                setFinished(false)
                resetForItem()
              }}
            >
              <RotateCcw size={16} /> Nochmal üben
            </Button>
            <Button variant="primary" fullWidth onClick={onDone}>
              Fertig
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const dockTools = (
    <>
      <button
        type="button"
        onClick={() => canvasRef.current?.undo()}
        disabled={strokeCount === 0 || phase !== 'input'}
        aria-label="Rückgängig"
        title="Rückgängig"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95 disabled:opacity-40"
      >
        <Undo2 size={17} />
      </button>
      <button
        type="button"
        onClick={() => setErasing((e) => !e)}
        disabled={phase !== 'input'}
        aria-pressed={erasing}
        aria-label={erasing ? 'Zeichnen' : 'Radierer'}
        title={erasing ? 'Zeichnen' : 'Radierer'}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition active:scale-95 disabled:opacity-40 ${
          erasing
            ? 'border-accent bg-accent text-white'
            : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
        }`}
      >
        <Eraser size={17} />
      </button>
      <button
        type="button"
        onClick={() => {
          canvasRef.current?.clear()
          setStrokeCount(0)
        }}
        disabled={strokeCount === 0 || phase !== 'input'}
        aria-label="Leeren"
        title="Leeren"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95 disabled:opacity-40"
      >
        <Trash2 size={17} />
      </button>
      <button
        type="button"
        onClick={() => setShowTemplate((v) => !v)}
        aria-pressed={showTemplate}
        aria-label={showTemplate ? 'Vorlage ausblenden' : 'Vorlage einblenden'}
        title={showTemplate ? 'Vorlage ausblenden' : 'Vorlage einblenden'}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition active:scale-95 ${
          showTemplate
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-separator bg-surface-2 text-label-2 hover:text-label'
        }`}
      >
        {showTemplate ? <Eye size={17} /> : <EyeOff size={17} />}
      </button>
      <button
        type="button"
        onClick={() => setStrokeSheetOpen(true)}
        aria-label="Strichfolge zeigen"
        title="Strichfolge zeigen"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95"
      >
        <Pencil size={17} />
      </button>
    </>
  )

  return (
    <>
      <ExerciseShell
        progress={(index + (phase === 'feedback' ? 1 : 0)) / Math.max(1, targets.length)}
        progressLabel={`${index + 1} / ${targets.length}`}
        onClose={onDone}
        closeLabel="Schreib-Übung beenden"
        prompt={current.subtitle}
        target={current.title}
        audio={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speak(current.speakText)}
              aria-label="Vorlesen"
              title="Vorlesen"
              className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft active:scale-95"
            >
              <Volume2 size={18} />
            </button>
            <button
              type="button"
              onClick={() => speakSlow(current.speakText)}
              aria-label="Langsam vorlesen"
              title="Langsam vorlesen"
              className="inline-flex h-11 items-center justify-center rounded-full border border-separator bg-surface-2 px-2.5 text-xs font-semibold text-label-2 transition hover:bg-accent-soft hover:text-label active:scale-95"
            >
              0,75×
            </button>
          </div>
        }
        phase={phase}
        onCheck={handleCheck}
        onNext={handleNext}
        onRetry={handleRetry}
        checkDisabled={strokeCount === 0}
        nextDisabled={needsSelfCheck}
        nextLabel={index + 1 >= targets.length ? 'Abschließen' : 'Weiter'}
        dockTools={dockTools}
        handedness={settings.handedness}
        palmGuard={palmGuard}
        feedback={feedback}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <HangulCanvas
            ref={canvasRef}
            background={settings.canvasBackground}
            templateText={current.char}
            showTemplate={showTemplate}
            syllableCount={Math.max(1, Array.from(current.char).length)}
            strokeWidth={settings.strokeWidth}
            handedness={settings.handedness}
            penOnly={settings.penOnlyMode}
            onPenOnlyChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
            erasing={erasing}
            onErasingChange={setErasing}
            disabled={phase !== 'input'}
            palmGuard={palmGuard}
            onStrokeCountChange={setStrokeCount}
            ariaLabel={`Zeichenfeld für ${current.title}`}
            className="flex-1"
          />

          {needsSelfCheck && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-separator bg-surface px-3 py-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2 text-2xl font-bold text-label">
                  {current.char}
                </span>
                <div className="text-xs text-label-2">
                  <p className="font-semibold text-label">Selbst-Check</p>
                  <p>{recognizedText ? `Erkannt: „${recognizedText}“` : 'Stimmt deine Form?'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleSelfCheck(false)}>
                  Nochmal
                </Button>
                <Button size="sm" variant="primary" onClick={() => handleSelfCheck(true)}>
                  <Check size={15} /> Stimmt
                </Button>
              </div>
            </div>
          )}
        </div>
      </ExerciseShell>

      <Sheet open={strokeSheetOpen} onClose={() => setStrokeSheetOpen(false)} title={`Strichfolge: ${current.title}`}>
        <div className="space-y-4">
          <StrokeOrder text={current.strokeChar} mode="animation" embedded />
          <StrokeOrder text={current.strokeChar} mode="numbers" embedded />
        </div>
      </Sheet>
    </>
  )
}
