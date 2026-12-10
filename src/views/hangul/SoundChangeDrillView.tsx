import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  Eraser,
  Keyboard,
  PenTool,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import { HangulCanvas, type HangulCanvasHandle } from '../../components/HangulCanvas'
import { HangulKeyboard, useDubeolsikInput } from '../../components/HangulKeyboard'
import { Badge, Button, Card, PageHeader, ProgressRing, SegmentedControl } from '../../components/ui'
import {
  checkSoundChangeAnswer,
  createSoundChangeDrills,
  type SoundChangeDrill,
  type SoundChangeFilter,
} from '../../lib/hangul/drills'
import { hangulKey, recordHangulBatch } from '../../lib/hangul/progress'
import { SOUND_CHANGE_LABELS, type SoundChangeRule } from '../../lib/hangul/soundChanges'
import { candidates } from '../../lib/ink'
import { createPalmGuard } from '../../lib/palmGuard'
import { playSound } from '../../lib/sounds'
import { speak, speakSlow, stopSpeech } from '../../lib/speech'
import { useApp } from '../../store'

type InputMode = 'keyboard' | 'handwriting'

const FILTER_OPTIONS: readonly { value: SoundChangeFilter; label: string }[] = [
  { value: 'all', label: 'Alle Regeln' },
  { value: 'liaison', label: 'Liaison' },
  { value: 'aspiration', label: 'Aspiration (ㅎ)' },
  { value: 'palatalization', label: 'Palatalisierung' },
  { value: 'double_batchim', label: 'Doppel-받침' },
  { value: 'nasal_tense', label: 'Nasal / Gespannt' },
]

interface SoundChangeOutcome {
  drill: SoundChangeDrill
  answer: string
  correct: boolean
}

function RuleBreakdown({ rules, word, expected }: { rules: SoundChangeRule[]; word: string; expected: string }) {
  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-separator bg-surface-2 px-3 py-2 text-center">
        <span className="text-lg font-bold text-label">{word}</span>
        <span className="mx-2 text-label-3">→</span>
        <span className="text-lg font-bold text-accent">[{expected}]</span>
      </div>
      {rules.map((r) => {
        const info = SOUND_CHANGE_LABELS[r]
        return (
          <div key={r} className="rounded-xl border border-separator bg-surface-2 px-3 py-2">
            <p className="text-xs font-bold text-label">{info.title}</p>
            <p className="mt-0.5 text-xs text-label-2">{info.descriptionDe}</p>
          </div>
        )
      })}
    </div>
  )
}

export function SoundChangeDrillView({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, updateHangul } = useApp()
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const palmGuard = useMemo(() => createPalmGuard(), [])

  const [filter, setFilter] = useState<SoundChangeFilter>('all')
  const [inputMode, setInputMode] = useState<InputMode>('keyboard')

  const [drills, setDrills] = useState<SoundChangeDrill[] | null>(null)
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [needsSelfCheck, setNeedsSelfCheck] = useState(false)
  const [recognizedText, setRecognizedText] = useState<string | null>(null)
  const [outcomes, setOutcomes] = useState<SoundChangeOutcome[]>([])
  const [finished, setFinished] = useState(false)

  const current = drills?.[index] ?? null

  useEffect(() => {
    return () => {
      stopSpeech()
      palmGuard.reset()
    }
  }, [palmGuard])

  const resetForItem = useCallback(() => {
    setTyped('')
    canvasRef.current?.clear()
    setStrokeCount(0)
    setErasing(false)
    setPhase('input')
    setFeedback(null)
    setNeedsSelfCheck(false)
    setRecognizedText(null)
  }, [])

  const startRound = useCallback(
    (nextFilter = filter) => {
      const round = createSoundChangeDrills({ filter: nextFilter, count: 10 })
      setDrills(round)
      setIndex(0)
      setOutcomes([])
      setFinished(false)
      resetForItem()
      if (round[0]) speak(round[0].word)
    },
    [filter, resetForItem],
  )

  const recordRulesProgress = useCallback(
    (drill: SoundChangeDrill, correct: boolean, answer: string) => {
      updateHangul((h) =>
        recordHangulBatch(
          h,
          drill.rules.map((r) => ({ key: hangulKey('rule', r), correct })),
        ),
      )
      setOutcomes((prev) => [...prev, { drill, answer, correct }])
    },
    [updateHangul],
  )

  const buildRuleSummary = (rules: SoundChangeRule[]) =>
    rules.map((r) => SOUND_CHANGE_LABELS[r].title).join(' · ')

  const handleCheckKeyboard = useCallback(() => {
    if (!current || phase !== 'input') return
    const check = checkSoundChangeAnswer(current.word, typed)
    recordRulesProgress(current, check.correct, typed.trim())

    const details = <RuleBreakdown rules={check.rules} word={current.word} expected={check.expected} />
    if (check.correct) {
      playSound('success')
      setFeedback({
        tone: 'success',
        title: `Richtig! ${current.word} → [${check.expected}]`,
        summary: buildRuleSummary(check.rules),
        details,
        detailsLabel: 'Regel-Erklärung',
      })
    } else {
      playSound('error')
      setFeedback({
        tone: 'danger',
        title: `Aussprache: [${check.expected}]`,
        summary: `Deine Eingabe: „${typed.trim() || '–'}“ · ${buildRuleSummary(check.rules)}`,
        details,
        detailsLabel: 'Regel-Erklärung',
      })
    }
    setPhase('feedback')
  }, [current, phase, recordRulesProgress, typed])

  const handleCheckHandwriting = useCallback(async () => {
    if (!current || phase !== 'input') return
    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) return

    setPhase('checking')
    setNeedsSelfCheck(false)
    setRecognizedText(null)

    let cands: string[] = []
    try {
      cands = await candidates(strokes)
    } catch {
      // Offline -> Selbst-Check
    }

    const best = cands[0] ?? null
    setRecognizedText(best)

    const matched = cands.some((c) => checkSoundChangeAnswer(current.word, c).correct)
    const details = <RuleBreakdown rules={current.rules} word={current.word} expected={current.expected} />

    if (matched) {
      playSound('success')
      recordRulesProgress(current, true, best ?? current.expected)
      setFeedback({
        tone: 'success',
        title: `Richtig! ${current.word} → [${current.expected}]`,
        summary: buildRuleSummary(current.rules),
        details,
        detailsLabel: 'Regel-Erklärung',
      })
      setPhase('feedback')
      return
    }

    if (best) {
      // Erkennung lieferte Text, stimmt aber nicht mit erwarteter Aussprache überein -> Selbst-Check erlauben
      setNeedsSelfCheck(true)
      setFeedback({
        tone: 'warning',
        title: `Lösung: [${current.expected}]`,
        summary: `Erkannt wurde „${best}“. Vergleiche selbst mit [${current.expected}] (${buildRuleSummary(current.rules)}).`,
        details,
        detailsLabel: 'Regel-Erklärung',
      })
      setPhase('feedback')
      return
    }

    // Kein Erkennungsergebnis (offline) -> Selbst-Check
    setNeedsSelfCheck(true)
    setFeedback({
      tone: 'neutral',
      title: `Lösung: [${current.expected}]`,
      summary: `Vergleiche deine Handschrift mit [${current.expected}] · ${buildRuleSummary(current.rules)}`,
      details,
      detailsLabel: 'Regel-Erklärung',
    })
    setPhase('feedback')
  }, [current, phase, recordRulesProgress])

  const handleCheck = () => {
    if (inputMode === 'keyboard') {
      handleCheckKeyboard()
    } else {
      void handleCheckHandwriting()
    }
  }

  const handleSelfCheck = (correct: boolean) => {
    if (!current) return
    setNeedsSelfCheck(false)
    recordRulesProgress(current, correct, recognizedText ?? (correct ? current.expected : '–'))
    const details = <RuleBreakdown rules={current.rules} word={current.word} expected={current.expected} />
    if (correct) {
      playSound('success')
      setFeedback({
        tone: 'success',
        title: `Richtig! ${current.word} → [${current.expected}]`,
        summary: buildRuleSummary(current.rules),
        details,
        detailsLabel: 'Regel-Erklärung',
      })
    } else {
      playSound('error')
      setFeedback({
        tone: 'danger',
        title: `Aussprache: [${current.expected}]`,
        summary: buildRuleSummary(current.rules),
        details,
        detailsLabel: 'Regel-Erklärung',
      })
    }
  }

  const handleNext = () => {
    if (!drills) return
    if (needsSelfCheck && current) {
      recordRulesProgress(current, false, recognizedText ?? '–')
      setNeedsSelfCheck(false)
    }
    if (index + 1 >= drills.length) {
      playSound('complete')
      setFinished(true)
      return
    }
    const nextIdx = index + 1
    setIndex(nextIdx)
    resetForItem()
    speak(drills[nextIdx].word)
  }

  const dubeolsik = useDubeolsikInput({
    value: typed,
    onChange: setTyped,
    enabled: Boolean(drills && current && inputMode === 'keyboard' && phase === 'input'),
    onEnter: () => {
      if (phase === 'input' && typed.trim()) handleCheckKeyboard()
    },
  })

  // Ergebnis-Ansicht
  if (drills && finished) {
    const rightCount = outcomes.filter((o) => o.correct).length
    const pct = Math.round((rightCount / Math.max(1, outcomes.length)) * 100)

    return (
      <div className="mx-auto w-full max-w-2xl pb-8">
        <Card className="flex flex-col items-center text-center">
          <ProgressRing value={pct} max={100} size={92} strokeWidth={7} tone={pct >= 75 ? 'success' : 'accent'}>
            {pct}%
          </ProgressRing>
          <h2 className="mt-4 text-xl font-bold text-label">Ausspracheregeln abgeschlossen</h2>
          <p className="mt-1 text-sm text-label-2">
            {rightCount} von {outcomes.length} Wörtern richtig transkribiert.
          </p>

          <div className="mt-5 w-full space-y-2 text-left">
            {outcomes.map((o, i) => (
              <div
                key={`${o.drill.id}-${i}`}
                className="flex items-center justify-between gap-2 rounded-2xl border border-separator bg-surface-2 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-label">
                    {o.drill.word} → <span className="text-accent">[{o.drill.expected}]</span>{' '}
                    <span className="font-normal text-label-2">({o.drill.german})</span>
                  </p>
                  <p className="text-xs text-label-2">{buildRuleSummary(o.drill.rules)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge tone={o.correct ? 'success' : 'danger'}>{o.correct ? 'Richtig' : 'Üben'}</Badge>
                  <button
                    type="button"
                    onClick={() => speak(o.drill.word)}
                    aria-label={`${o.drill.word} anhören`}
                    className="grid h-9 w-9 place-items-center rounded-full border border-separator bg-surface text-label hover:bg-accent-soft"
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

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
    const dockTools = (
      <>
        <button
          type="button"
          onClick={() => {
            setInputMode((m) => (m === 'keyboard' ? 'handwriting' : 'keyboard'))
          }}
          disabled={phase !== 'input'}
          aria-label={inputMode === 'keyboard' ? 'Auf Handschrift wechseln' : 'Auf Tastatur wechseln'}
          title={inputMode === 'keyboard' ? 'Auf Handschrift wechseln' : 'Auf Tastatur wechseln'}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-separator bg-surface-2 px-3 text-xs font-semibold text-label transition hover:bg-accent-soft active:scale-95 disabled:opacity-40"
        >
          {inputMode === 'keyboard' ? <PenTool size={15} /> : <Keyboard size={15} />}
          <span className="hidden sm:inline">{inputMode === 'keyboard' ? 'Stift' : 'Tastatur'}</span>
        </button>

        {inputMode === 'handwriting' && (
          <>
            <button
              type="button"
              onClick={() => canvasRef.current?.undo()}
              disabled={strokeCount === 0 || phase !== 'input'}
              aria-label="Rückgängig"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft disabled:opacity-40"
            >
              <Undo2 size={16} />
            </button>
            <button
              type="button"
              onClick={() => setErasing((e) => !e)}
              disabled={phase !== 'input'}
              aria-pressed={erasing}
              aria-label="Radierer"
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition disabled:opacity-40 ${
                erasing
                  ? 'border-accent bg-accent text-white'
                  : 'border-separator bg-surface-2 text-label hover:bg-accent-soft'
              }`}
            >
              <Eraser size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                canvasRef.current?.clear()
                setStrokeCount(0)
              }}
              disabled={strokeCount === 0 || phase !== 'input'}
              aria-label="Leeren"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-separator bg-surface-2 text-label transition hover:bg-accent-soft disabled:opacity-40"
            >
              <Trash2 size={16} />
            </button>
          </>
        )}
      </>
    )

    return (
      <ExerciseShell
        progress={(index + (phase === 'feedback' ? 1 : 0)) / drills.length}
        progressLabel={`${index + 1} / ${drills.length}`}
        onClose={() => {
          stopSpeech()
          setDrills(null)
        }}
        closeLabel="Ausspracheregeln-Trainer beenden"
        prompt="Schreibe die tatsächliche Aussprache in Hangul (z. B. 독일 → 도길)"
        target={
          <span className="inline-flex items-baseline gap-2">
            <span className="text-xl font-bold sm:text-2xl">{current.word}</span>
            <span className="text-sm font-normal text-label-2">— {current.german}</span>
          </span>
        }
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
        onRetry={
          phase === 'feedback'
            ? () => {
                resetForItem()
              }
            : undefined
        }
        checkDisabled={inputMode === 'keyboard' ? !typed.trim() : strokeCount === 0}
        nextDisabled={needsSelfCheck}
        nextLabel={index + 1 >= drills.length ? 'Ergebnis' : 'Weiter'}
        dockTools={dockTools}
        handedness={settings.handedness}
        palmGuard={palmGuard}
        feedback={feedback}
      >
        {inputMode === 'keyboard' ? (
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-2.5">
            <div className="flex flex-1 flex-col items-center justify-center gap-2">
              {current.hint && (
                <Badge tone="accent">{current.hint}</Badge>
              )}
              <div className="w-full max-w-md">
                <label htmlFor="sound-change-input" className="sr-only">
                  Aussprache in Hangul eingeben
                </label>
                <input
                  id="sound-change-input"
                  ref={inputRef}
                  type="text"
                  value={typed}
                  disabled={phase !== 'input'}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={dubeolsik.onKeyDown}
                  onBlur={dubeolsik.onBlur}
                  placeholder="Aussprache tippen (z. B. 도길)…"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full rounded-2xl border border-separator bg-surface px-4 py-3.5 text-center text-2xl font-bold text-label outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:opacity-75"
                />
              </div>
            </div>

            {phase === 'input' && (
              <HangulKeyboard
                layout={settings.keyboardLayout}
                onLayoutChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
                onInputJamo={dubeolsik.inputJamo}
                onBackspace={dubeolsik.backspace}
                onSpace={dubeolsik.space}
                onEnter={typed.trim() ? handleCheckKeyboard : undefined}
                defaultOpen
              />
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <HangulCanvas
              ref={canvasRef}
              background={settings.canvasBackground}
              syllableCount={Math.max(2, Array.from(current.expected).length)}
              strokeWidth={settings.strokeWidth}
              handedness={settings.handedness}
              penOnly={settings.penOnlyMode}
              onPenOnlyChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
              erasing={erasing}
              onErasingChange={setErasing}
              disabled={phase !== 'input'}
              palmGuard={palmGuard}
              onStrokeCountChange={setStrokeCount}
              ariaLabel={`Zeichenfeld für die Aussprache von ${current.word}`}
              className="flex-1"
            />

            {needsSelfCheck && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-separator bg-surface px-3 py-2">
                <div className="text-xs text-label-2">
                  <p className="font-semibold text-label">
                    Selbst-Check: Erwartet <span className="text-accent">[{current.expected}]</span>
                  </p>
                  <p>{recognizedText ? `Erkannt: „${recognizedText}“` : 'Stimmt deine geschriebene Aussprache?'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => handleSelfCheck(false)}>
                    Falsch
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => handleSelfCheck(true)}>
                    <Check size={15} /> Stimmt
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </ExerciseShell>
    )
  }

  // Start-/Auswahlseite
  return (
    <div className="mx-auto w-full max-w-3xl pb-8">
      <PageHeader
        title="Ausspracheregeln-Trainer"
        subtitle="Liaison, Aspiration, Palatalisierung & Doppel-받침 aktiv in Hangul schreiben"
        right={
          <Button variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={16} /> Übersicht
          </Button>
        }
      />

      <Card className="mb-4 space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-2">Regel-Fokus</p>
          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFilter(opt.value)}
                aria-pressed={filter === opt.value}
                className={`min-h-11 rounded-full border px-3.5 text-xs font-semibold transition active:scale-95 ${
                  filter === opt.value
                    ? 'border-accent bg-accent text-white'
                    : 'border-separator bg-surface-2 text-label-2 hover:text-label'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-2">Eingabeart</p>
          <SegmentedControl<InputMode>
            label="Eingabeart"
            value={inputMode}
            onChange={setInputMode}
            fullWidth
            options={[
              { value: 'keyboard', label: '2-Set-Tastatur' },
              { value: 'handwriting', label: 'Handschrift (Canvas)' },
            ]}
          />
        </div>

        <Button variant="primary" size="lg" fullWidth onClick={() => startRound()}>
          <Sparkles size={18} /> Training starten
        </Button>
      </Card>

      {/* Regel-Übersicht */}
      <Card>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-label-2">
          Wichtige Ausspracheregeln im Überblick
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              { rule: 'liaison', sample: '독일 → [도길], 한국어 → [한구거]' },
              { rule: 'aspiration', sample: '좋다 → [조타], 괜찮다 → [괜찬타]' },
              { rule: 'palatalization', sample: '같이 → [가치], 굳이 → [구지]' },
              { rule: 'h_deletion', sample: '싫어하다 → [시러하다], 좋아요 → [조아요]' },
              { rule: 'cluster_simplification', sample: '읽다 → [익따], 없다 → [업따]' },
              { rule: 'nasalization', sample: '합니다 → [함니다], 국물 → [궁물]' },
            ] as const
          ).map(({ rule, sample }) => {
            const info = SOUND_CHANGE_LABELS[rule]
            return (
              <div key={rule} className="rounded-2xl border border-separator bg-surface-2 p-3">
                <p className="text-sm font-bold text-label">{info.title}</p>
                <p className="mt-0.5 text-xs text-label-2">{info.descriptionDe}</p>
                <p className="mt-1.5 text-xs font-semibold text-accent">{sample}</p>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
