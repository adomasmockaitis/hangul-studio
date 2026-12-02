import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronUp, ClipboardCheck,
  Clock, Eraser, Flag, KeyRound, Keyboard, ListChecks, Loader2, PenLine, RotateCcw, Send, Trash2, Undo2, X,
} from 'lucide-react'
import { eraseStrokesAt, isPenEraser, RailButton, RailRow, useHandSide } from '../components/CanvasRail'
import { SentenceWriter } from '../components/SentenceWriter'
import { Group, List, ListRow, PageHeader, Segmented, StartButton, useConfirm } from '../components/ui'
import { useActiveTest } from '../lib/activeTest'
import { generateExam } from '../lib/exam/generate'
import { emptyExamAnswers, gradeExam } from '../lib/exam/grade'
import {
  formatExamTimer, loadActiveExam, loadExamHistory, loadExamInputMode, saveActiveExam,
  saveExamAttempt, saveExamInputMode, subscribeExamStorage, updateExamAttempt,
} from '../lib/exam/storage'
import {
  EXAM_DURATION_MS, REQUIRED_PARTICLE_FORMS,
  type ActiveExamState, type ExamAttempt, type ExamInputMode, type ExamPaper,
} from '../lib/exam/types'
import { activeOnly } from '../lib/folders'
import { callGeminiWithFallback } from '../lib/gemini'
import { candidates, strokesToPng, type Pt, type Stroke } from '../lib/ink'
import { parseSentence } from '../lib/particles/forms'
import { navigate } from '../lib/route'
import { playSound } from '../lib/sounds'
import { useApp } from '../store'

type ExamPhase = 'start' | 'creating' | 'running' | 'grading' | 'result'

export interface FlatTask {
  key: string
  part: 1 | 2 | 3 | 4
  itemIndex: number
  label: string
}

export function buildFlatTasks(exam: ExamPaper): FlatTask[] {
  const out: FlatTask[] = []
  exam.part1.forEach((_, i) => out.push({ key: `1.${i + 1}`, part: 1, itemIndex: i, label: `1.${i + 1}` }))
  exam.part2.forEach((_, i) => out.push({ key: `2.${i + 1}`, part: 2, itemIndex: i, label: `2.${i + 1}` }))
  exam.part3.forEach((_, i) => out.push({ key: `3.${i + 1}`, part: 3, itemIndex: i, label: `3.${i + 1}` }))
  exam.part4.forEach((_, i) => out.push({ key: `4.${i + 1}`, part: 4, itemIndex: i, label: `4.${i + 1}` }))
  return out
}

export function isTaskAnswered(state: ActiveExamState, task: FlatTask): boolean {
  const { answers, exam } = state
  if (task.part === 1) return Boolean(answers.part1[task.itemIndex]?.trim())
  if (task.part === 2) return Boolean(answers.part2[task.itemIndex]?.trim())
  if (task.part === 4) return Boolean(answers.part4[task.itemIndex]?.trim())
  const item = exam.part3[task.itemIndex]
  if (!item) return false
  try {
    const gapCount = parseSentence(item.ko).gaps.length
    const row = answers.part3[task.itemIndex] ?? []
    return gapCount > 0 && Array.from({ length: gapCount }, (_, g) => Boolean(row[g]?.trim())).every(Boolean)
  } catch {
    return false
  }
}

/** Liest eine handgeschriebene Partikel oder Kopula neutral (ohne Zielwort-Vorgabe, ohne Richtig/Falsch) */
async function readNeutralHandwriting(
  strokes: Stroke[],
  opts: { apiKey: string; model: string; lineWidth: number },
): Promise<string> {
  if (!strokes.length) return ''
  if (opts.apiKey.trim()) {
    try {
      const png = strokesToPng(strokes, opts.lineWidth)
      const prompt =
        'Das Bild zeigt handgeschriebenes koreanisches Hangul (schwarz auf weiß) aus einer Klausur – meistens eine kurze Partikel (1–2 Silben) oder ein kurzes Wort. ' +
        'Lies Silbe für Silbe als fertige Hangul-Silben (gib NIEMALS einzelne Jamo wie ㅇ, ㄷ oder ㅏ getrennt aus; ein etwas abgesetzter Vokal gehört zur selben Silbe). ' +
        'Richtung entscheidet: kurzer Strich RECHTS vom senkrechten Strich = ㅏ/ㅑ, LINKS = ㅓ/ㅕ; OBEN an der waagerechten Linie = ㅗ/ㅛ, UNTEN = ㅜ/ㅠ. ' +
        'Lies exakt, was dort steht, ohne zu raten. Antworte nur als JSON: {"recognizedText":"<gelesener Text>"}. Nichts lesbar: "".'
      const { text } = await callGeminiWithFallback(
        opts.apiKey.trim(),
        opts.model,
        [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: png } }],
        undefined,
        { fast: true, budgetMs: 12_000, maxTokens: 60, lowRes: false },
      )
      const cleaned = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim()
      const parsed = JSON.parse(cleaned) as { recognizedText?: unknown }
      const rec = String(parsed.recognizedText ?? '').replace(/\s+/g, '').trim()
      if (rec) return rec
    } catch {
      /* Ausweich auf Input Tools */
    }
  }
  try {
    const cands = await candidates(strokes)
    if (cands[0]) return cands[0].replace(/\s+/g, '').trim()
  } catch {
    /* nichts lesbar */
  }
  return ''
}

export function Exam({ resetSignal = 0 }: { resetSignal?: number }) {
  const { words, folders, settings } = useApp()
  const confirm = useConfirm()
  const apiKey = settings.geminiApiKey.trim()
  const activeVocabCount = useMemo(() => activeOnly(words, folders).length, [words, folders])

  const [active, setActive] = useState<ActiveExamState | null>(() => loadActiveExam())
  const [history, setHistory] = useState<ExamAttempt[]>(() => loadExamHistory())
  const [phase, setPhase] = useState<ExamPhase>(() => (loadActiveExam() ? 'running' : 'start'))
  const [statusMsg, setStatusMsg] = useState('')
  const [createError, setCreateError] = useState<string | null>(null)
  const [selectedAttempt, setSelectedAttempt] = useState<ExamAttempt | null>(null)
  const [regrading, setRegrading] = useState(false)
  const [inputMode, setInputMode] = useState<ExamInputMode>(() => loadExamInputMode())
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    const cur = loadActiveExam()
    return cur ? Math.max(0, cur.startedAt + cur.durationMs - Date.now()) : EXAM_DURATION_MS
  })

  const submittingRef = useRef(false)
  const activeRef = useRef<ActiveExamState | null>(active)
  activeRef.current = active

  // Bei erneutem Klick auf den Tab „Klausur“ (wenn keine Klausur läuft): zurück zur Klausur-Übersicht
  const lastReset = useRef(resetSignal)
  useEffect(() => {
    if (resetSignal !== lastReset.current) {
      lastReset.current = resetSignal
      if (phase === 'result') {
        setSelectedAttempt(null)
        setPhase('start')
      }
    }
  }, [resetSignal, phase])

  useEffect(() => {
    return subscribeExamStorage(() => {
      setHistory(loadExamHistory())
    })
  }, [])

  const changeInputMode = (m: ExamInputMode) => {
    setInputMode(m)
    saveExamInputMode(m)
  }

  const updateActive = useCallback((updater: (prev: ActiveExamState) => ActiveExamState) => {
    setActive((prev) => {
      if (!prev) return prev
      const next = updater(prev)
      saveActiveExam(next)
      return next
    })
  }, [])

  const submitExam = useCallback(async () => {
    const snap = activeRef.current
    if (!snap || submittingRef.current) return
    submittingRef.current = true
    saveActiveExam(null)
    setActive(null)
    setPhase('grading')
    setStatusMsg('Teil 2 und 3 werden ausgewertet …')
    navigate('/klausur')

    try {
      const result = await gradeExam(apiKey, snap.exam, snap.answers, {
        model: settings.geminiModel,
        onStatus: setStatusMsg,
      })
      const attempt: ExamAttempt = {
        id: snap.exam.id || `attempt-${Date.now().toString(36)}`,
        startedAt: snap.startedAt,
        finishedAt: Date.now(),
        exam: snap.exam,
        answers: snap.answers,
        result,
      }
      const updated = saveExamAttempt(attempt)
      setHistory(updated)
      setSelectedAttempt(attempt)
      playSound('complete')
      setPhase('result')
    } finally {
      submittingRef.current = false
    }
  }, [apiKey, settings.geminiModel])

  // Navigations-Sperre während einer laufenden Klausur (nur „Klausur“ und „Einstellungen“ sind frei)
  useActiveTest(phase === 'running' && active !== null, 'Klausur', () => void submitExam(), ['klausur', 'einstellungen'])

  // Rückwärts-Timer & automatische Abgabe bei Zeitablauf (auch sofort beim Wiederöffnen)
  useEffect(() => {
    if (phase !== 'running' || !active) return
    const tick = () => {
      const rem = Math.max(0, active.startedAt + active.durationMs - Date.now())
      setRemainingMs(rem)
      if (rem <= 0) {
        void submitExam()
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [phase, active, submitExam])

  const startNewExam = async () => {
    if (!apiKey) return
    setCreateError(null)
    setStatusMsg('Klausur wird erstellt …')
    setPhase('creating')
    try {
      const exam = await generateExam(apiKey, words, {
        model: settings.geminiModel,
        folders,
        onStatus: setStatusMsg,
      })
      const nextState: ActiveExamState = {
        exam,
        answers: emptyExamAnswers(exam),
        flags: [],
        startedAt: Date.now(),
        durationMs: EXAM_DURATION_MS,
        currentIndex: 0,
      }
      saveActiveExam(nextState)
      setActive(nextState)
      setRemainingMs(EXAM_DURATION_MS)
      setSelectedAttempt(null)
      setPhase('running')
      window.scrollTo({ top: 0 })
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Die Klausur konnte gerade nicht erstellt werden.')
    }
  }

  const handleManualSubmit = async () => {
    if (!active) return
    const tasks = buildFlatTasks(active.exam)
    const doneCount = tasks.filter((t) => isTaskAnswered(active, t)).length
    const openCount = tasks.length - doneCount
    const ok = await confirm({
      title: 'Klausur jetzt abgeben?',
      message:
        openCount > 0
          ? `Es ${openCount === 1 ? 'ist noch 1 Aufgabe' : `sind noch ${openCount} Aufgaben`} unbearbeitet (${doneCount} von ${tasks.length} bearbeitet). Nach der Abgabe sind keine Änderungen mehr möglich.`
          : `Alle ${tasks.length} Aufgaben sind bearbeitet. Möchtest du jetzt abgeben und auswerten lassen?`,
      confirmLabel: 'Jetzt abgeben',
      cancelLabel: 'Weiter schreiben',
      destructive: openCount > 0,
    })
    if (ok) void submitExam()
  }

  const retryAiGrading = async (attempt: ExamAttempt) => {
    if (!apiKey || regrading) return
    setRegrading(true)
    try {
      const result = await gradeExam(apiKey, attempt.exam, attempt.answers, {
        model: settings.geminiModel,
      })
      const updatedAttempt: ExamAttempt = { ...attempt, result }
      const nextHist = updateExamAttempt(updatedAttempt)
      setHistory(nextHist)
      setSelectedAttempt(updatedAttempt)
      if (result.aiGraded) playSound('success')
    } finally {
      setRegrading(false)
    }
  }

  if (phase === 'creating') {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title="Klausur-Simulation" subtitle="Vorbereitung" collapsible={false} />
        {createError ? (
          <div className="card fade-up space-y-4 p-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red/15 text-red">
              <AlertTriangle size={26} />
            </div>
            <h2 className="text-lg font-bold">Klausur konnte nicht erstellt werden</h2>
            <p className="mx-auto max-w-md text-sm text-label-2">{createError}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button className="btn-soft" onClick={() => { setCreateError(null); setPhase('start') }}>
                Abbrechen
              </button>
              <button className="btn-primary" onClick={() => void startNewExam()}>
                <RotateCcw size={16} /> Nochmal versuchen
              </button>
            </div>
          </div>
        ) : (
          <div className="card fade-up flex flex-col items-center gap-3 p-8 text-center">
            <Loader2 className="animate-spin text-blue" size={32} />
            <h2 className="text-lg font-bold">Klausur wird erstellt …</h2>
            <p className="max-w-md text-sm text-label-2">
              {statusMsg || 'Aufgaben werden zusammengestellt …'} Dies kann bis zu einer Minute dauern.
            </p>
          </div>
        )}
      </div>
    )
  }

  if (phase === 'grading') {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title="Klausur-Simulation" subtitle="Auswertung" collapsible={false} />
        <div className="card fade-up flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 className="animate-spin text-blue" size={32} />
          <h2 className="text-lg font-bold">Wird ausgewertet …</h2>
          <p className="max-w-md text-sm text-label-2">
            {statusMsg || 'Teil 2 und 3 werden geprüft, Gemini bewertet Teil 1 und 4 …'}
          </p>
        </div>
      </div>
    )
  }

  if (phase === 'running' && active) {
    return (
      <RunningExamView
        state={active}
        remainingMs={remainingMs}
        inputMode={inputMode}
        onChangeInputMode={changeInputMode}
        onUpdate={updateActive}
        onSubmit={() => void handleManualSubmit()}
      />
    )
  }

  if (phase === 'result' && selectedAttempt) {
    return (
      <ExamResultView
        attempt={selectedAttempt}
        hasApiKey={Boolean(apiKey)}
        regrading={regrading}
        onRetryGrade={() => void retryAiGrading(selectedAttempt)}
        onNewExam={() => void startNewExam()}
        onBack={() => {
          setSelectedAttempt(null)
          setPhase('start')
        }}
      />
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title="Klausur-Simulation" subtitle="Koreanisch A1 unter echten Prüfungsbedingungen" />

      <div className="card fade-up space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue text-white shadow-sm" aria-hidden>
            <ClipboardCheck size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">4 Teile · 90 Minuten · ca. 55 Punkte</h2>
            <p className="mt-1 text-sm text-label-2">
              Freie Antworten auf Koreanisch, Sätze mit <span lang="ko">예요/이에요</span>, alle 17 Partikelformen im Lückentext und Übersetzungen ins Deutsche.
              Keine Tipps, kein Vorlesen und keine Zwischenwertung – ausgewertet wird erst nach der Abgabe.
            </p>
            <p className="mt-2 text-xs text-label-3">
              Aktiver Wortschatz: {activeVocabCount} {activeVocabCount === 1 ? 'Wort' : 'Wörter'} aus deinen aktiven Ordnern.
            </p>
          </div>
        </div>

        {!apiKey && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-orange/15 px-4 py-3 text-sm">
            <span className="flex items-center gap-2 text-label">
              <KeyRound size={16} className="shrink-0 text-orange" />
              Für die Klausur-Erstellung und Bewertung wird ein Gemini-API-Key benötigt.
            </span>
            <button type="button" className="font-semibold text-blue hover:underline" onClick={() => navigate('/einstellungen/ki')}>
              Zu den Einstellungen →
            </button>
          </div>
        )}

        <StartButton onClick={() => void startNewExam()} disabled={!apiKey}>
          Klausur schreiben
        </StartButton>
      </div>

      {history.length > 0 && (
        <List title="Bisherige Klausuren">
          {history.map((att) => {
            const r = att.result
            const dateStr = new Date(att.finishedAt).toLocaleDateString('de-DE', {
              day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
            })
            const badge = !r.aiGraded ? (
              <span className="shrink-0 rounded-full bg-orange/15 px-2.5 py-0.5 text-xs font-semibold text-orange">
                Teil 1/4 offen
              </span>
            ) : r.passed ? (
              <span className="shrink-0 rounded-full bg-green/15 px-2.5 py-0.5 text-xs font-semibold text-green">
                Note {r.note} · bestanden
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">
                Note {r.note} · nicht bestanden
              </span>
            )
            return (
              <ListRow
                key={att.id}
                title={dateStr}
                subtitle={`${r.totalPoints} / ${r.maxPoints} Punkte (${Math.round(r.percent)} %)`}
                right={badge}
                onClick={() => {
                  setSelectedAttempt(att)
                  setPhase('result')
                }}
              />
            )
          })}
        </List>
      )}
    </div>
  )
}

// ---------- Laufende Klausur ----------

const PART_TITLES: Record<1 | 2 | 3 | 4, { short: string; instruction: string; pointsHint: string }> = {
  1: {
    short: 'Teil 1',
    instruction: '1. Schreiben Sie die Antworten auf Koreanisch.',
    pointsHint: '2 Punkte · ganzer Satz auf Koreanisch',
  },
  2: {
    short: 'Teil 2',
    instruction: '2. Bilden Sie einen Satz. (ㄱ. 예요. · ㄴ. 이에요.)',
    pointsHint: '1 Punkt · 예요 oder 이에요 ergänzen',
  },
  3: {
    short: 'Teil 3',
    instruction: '3. Ergänzen Sie mit den angegebenen Partikeln.',
    pointsHint: '1 Punkt je Lücke',
  },
  4: {
    short: 'Teil 4',
    instruction: '4. Übersetzen Sie ins Deutsche.',
    pointsHint: '2 Punkte · deutsche Übersetzung',
  },
}

function RunningExamView({
  state,
  remainingMs,
  inputMode,
  onChangeInputMode,
  onUpdate,
  onSubmit,
}: {
  state: ActiveExamState
  remainingMs: number
  inputMode: ExamInputMode
  onChangeInputMode: (m: ExamInputMode) => void
  onUpdate: (fn: (prev: ActiveExamState) => ActiveExamState) => void
  onSubmit: () => void
}) {
  const tasks = useMemo(() => buildFlatTasks(state.exam), [state.exam])
  const idx = Math.min(Math.max(0, state.currentIndex), Math.max(0, tasks.length - 1))
  const currentTask = tasks[idx]
  const [dirOpen, setDirOpen] = useState(false)
  const [glossaryOpen, setGlossaryOpen] = useState(false)
  const [activeGap, setActiveGap] = useState(0)

  useEffect(() => {
    setActiveGap(0)
  }, [currentTask?.key])

  const answeredCount = useMemo(() => tasks.filter((t) => isTaskAnswered(state, t)).length, [tasks, state])
  const flagsSet = useMemo(() => new Set(state.flags), [state.flags])
  const isFlagged = currentTask ? flagsSet.has(currentTask.key) : false

  const remSec = Math.ceil(remainingMs / 1000)
  const timerCls =
    remSec <= 60
      ? 'bg-red/15 text-red animate-pulse'
      : remSec <= 600
        ? 'bg-orange/15 text-orange'
        : 'bg-fill-3 text-label'

  const goTo = (nextIdx: number) => {
    const clamped = Math.min(Math.max(0, nextIdx), tasks.length - 1)
    onUpdate((prev) => ({ ...prev, currentIndex: clamped }))
    setDirOpen(false)
  }

  const toggleFlag = (key: string) => {
    playSound('tap')
    onUpdate((prev) => {
      const has = prev.flags.includes(key)
      return { ...prev, flags: has ? prev.flags.filter((k) => k !== key) : [...prev.flags, key] }
    })
  }

  const grouped = useMemo(() => {
    const parts: [1 | 2 | 3 | 4, { task: FlatTask; index: number }[]][] = [
      [1, []],
      [2, []],
      [3, []],
      [4, []],
    ]
    tasks.forEach((task, index) => {
      parts[task.part - 1][1].push({ task, index })
    })
    return parts
  }, [tasks])

  if (!currentTask) return null
  const meta = PART_TITLES[currentTask.part]

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      {/* Kopfzeile mit Rückwärts-Timer, Fortschritt und Abgeben */}
      <div className="card sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums ${timerCls}`}>
            <Clock size={15} /> {formatExamTimer(remainingMs)}
          </span>
          <span className="text-xs font-medium text-label-2 sm:text-sm">
            <b className="tabular-nums text-label">{answeredCount}</b> von <span className="tabular-nums">{tasks.length}</span> bearbeitet
          </span>
        </div>
        <button type="button" className="btn-primary !min-h-9 !px-4 !py-1.5 text-sm" onClick={onSubmit}>
          <Send size={15} /> Abgeben
        </button>
      </div>

      {/* Mobil: ein-/ausklappbares Aufgabenverzeichnis */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setDirOpen((o) => !o)}
          aria-expanded={dirOpen}
          className="card flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold"
        >
          <span className="flex items-center gap-2">
            <ListChecks size={17} className="text-blue" />
            Aufgabenverzeichnis · Aufgabe {currentTask.label}
            {state.flags.length > 0 && (
              <span className="rounded-full bg-orange/15 px-2 py-0.5 text-xs text-orange">
                {state.flags.length} markiert
              </span>
            )}
          </span>
          {dirOpen ? <ChevronUp size={18} className="text-label-2" /> : <ChevronDown size={18} className="text-label-2" />}
        </button>
        {dirOpen && (
          <div className="card fade-up mt-2 p-4">
            <TaskDirectory grouped={grouped} state={state} currentIndex={idx} flagsSet={flagsSet} onSelect={goTo} />
          </div>
        )}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        {/* Desktop: festes Aufgabenverzeichnis links */}
        <aside className="card hidden p-4 lg:block">
          <p className="label mb-3">Aufgabenverzeichnis</p>
          <TaskDirectory grouped={grouped} state={state} currentIndex={idx} flagsSet={flagsSet} onSelect={goTo} />
        </aside>

        {/* Hauptbereich: Aktuelle Aufgabe */}
        <div className="space-y-4">
          <div className="card space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-separator pb-3">
              <div>
                <p className="text-xs font-semibold text-blue">Aufgabe {currentTask.label} · {meta.pointsHint}</p>
                <h2 className="mt-0.5 text-base font-bold sm:text-lg">{meta.instruction}</h2>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(currentTask.key)}
                aria-pressed={isFlagged}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  isFlagged ? 'bg-orange/15 text-orange' : 'bg-fill-3 text-label-2 hover:bg-fill-2'
                }`}
              >
                <Flag size={14} fill={isFlagged ? 'currentColor' : 'none'} />
                {isFlagged ? 'Markiert' : 'Später ansehen'}
              </button>
            </div>

            {/* Teil 3: Kasten mit allen 17 Partikeln wie auf dem Blatt */}
            {currentTask.part === 3 && (
              <div className="rounded-2xl border border-separator bg-fill-4 px-3.5 py-2.5 text-center" lang="ko">
                <p className="mb-1 font-sans text-[11px] font-medium text-label-3">Verfügbare Partikeln</p>
                <div className="flex flex-wrap justify-center gap-x-2.5 gap-y-1 text-base font-semibold sm:text-lg">
                  {REQUIRED_PARTICLE_FORMS.map((p) => (
                    <span key={p}>{p}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Umschalter Zeichnen ↔ Tippen für Koreanisch (Teil 1–3) */}
            {currentTask.part !== 4 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-label-2">Eingabe Koreanisch</span>
                <Segmented<ExamInputMode>
                  label="Eingabeart Koreanisch"
                  value={inputMode}
                  onChange={onChangeInputMode}
                  options={[
                    { value: 'write', label: <><PenLine size={14} /> Zeichnen</> },
                    { value: 'keyboard', label: <><Keyboard size={14} /> Tippen</> },
                  ]}
                />
              </div>
            )}

            {/* Aufgabenspezifische Darstellung & Eingabe */}
            {currentTask.part === 1 && (
              <Part1TaskBody
                key={currentTask.key}
                question={state.exam.part1[currentTask.itemIndex]?.q ?? ''}
                value={state.answers.part1[currentTask.itemIndex] ?? ''}
                inputMode={inputMode}
                onChange={(val) =>
                  onUpdate((prev) => {
                    const part1 = [...prev.answers.part1]
                    part1[currentTask.itemIndex] = val
                    return { ...prev, answers: { ...prev.answers, part1 } }
                  })
                }
              />
            )}

            {currentTask.part === 2 && (
              <Part2TaskBody
                key={currentTask.key}
                stem={state.exam.part2[currentTask.itemIndex]?.stem ?? ''}
                value={state.answers.part2[currentTask.itemIndex] ?? ''}
                inputMode={inputMode}
                onChange={(val) =>
                  onUpdate((prev) => {
                    const part2 = [...prev.answers.part2]
                    part2[currentTask.itemIndex] = val
                    return { ...prev, answers: { ...prev.answers, part2 } }
                  })
                }
              />
            )}

            {currentTask.part === 3 && (
              <Part3TaskBody
                key={currentTask.key}
                ko={state.exam.part3[currentTask.itemIndex]?.ko ?? ''}
                values={state.answers.part3[currentTask.itemIndex] ?? []}
                activeGap={activeGap}
                onSelectGap={setActiveGap}
                inputMode={inputMode}
                onChangeGap={(gapIdx, val) =>
                  onUpdate((prev) => {
                    const part3 = prev.answers.part3.map((r) => [...r])
                    const row = [...(part3[currentTask.itemIndex] ?? [])]
                    row[gapIdx] = val
                    part3[currentTask.itemIndex] = row
                    return { ...prev, answers: { ...prev.answers, part3 } }
                  })
                }
              />
            )}

            {currentTask.part === 4 && (
              <Part4TaskBody
                ko={state.exam.part4[currentTask.itemIndex]?.ko ?? ''}
                value={state.answers.part4[currentTask.itemIndex] ?? ''}
                onChange={(val) =>
                  onUpdate((prev) => {
                    const part4 = [...prev.answers.part4]
                    part4[currentTask.itemIndex] = val
                    return { ...prev, answers: { ...prev.answers, part4 } }
                  })
                }
              />
            )}

            {/* Aufklappbare Klausur-Wortliste wie unten auf dem Übungsblatt */}
            {state.exam.glossary.length > 0 && (
              <div className="border-t border-separator pt-3">
                <button
                  type="button"
                  onClick={() => setGlossaryOpen((o) => !o)}
                  aria-expanded={glossaryOpen}
                  className="flex w-full items-center justify-between text-left text-xs font-semibold text-label-2 hover:text-label"
                >
                  <span className="flex items-center gap-1.5">
                    <BookOpen size={14} className="text-blue" />
                    Wortliste ({state.exam.glossary.length} Angaben)
                  </span>
                  {glossaryOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {glossaryOpen && (
                  <p className="fade-up mt-2 rounded-2xl bg-fill-4 p-3 text-xs leading-relaxed text-label-2">
                    {state.exam.glossary.map((g, i) => (
                      <span key={g.ko}>
                        {i > 0 && ', '}
                        <b lang="ko" className="font-semibold text-label">{g.ko}</b>: {g.de}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Zurück / Weiter */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              className="btn-soft"
              disabled={idx === 0}
              onClick={() => goTo(idx - 1)}
            >
              <ArrowLeft size={16} /> Zurück
            </button>
            <span className="text-xs tabular-nums text-label-3">
              {idx + 1} / {tasks.length}
            </span>
            {idx + 1 < tasks.length ? (
              <button type="button" className="btn-primary" onClick={() => goTo(idx + 1)}>
                Weiter <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={onSubmit}>
                <Send size={16} /> Klausur abgeben
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function TaskDirectory({
  grouped,
  state,
  currentIndex,
  flagsSet,
  onSelect,
}: {
  grouped: [1 | 2 | 3 | 4, { task: FlatTask; index: number }[]][]
  state: ActiveExamState
  currentIndex: number
  flagsSet: Set<string>
  onSelect: (index: number) => void
}) {
  return (
    <div className="space-y-3">
      {grouped.map(([part, entries]) => (
        <div key={part}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-label-3">
            Teil {part}
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-4">
            {entries.map(({ task, index }) => {
              const done = isTaskAnswered(state, task)
              const flagged = flagsSet.has(task.key)
              const isCurrent = index === currentIndex
              return (
                <button
                  key={task.key}
                  type="button"
                  onClick={() => onSelect(index)}
                  className={`relative flex h-9 items-center justify-center rounded-xl text-xs font-semibold tabular-nums transition ${
                    done ? 'bg-blue/15 text-blue' : 'bg-fill-3 text-label-2 hover:bg-fill-2'
                  } ${isCurrent ? 'ring-2 ring-blue' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`Aufgabe ${task.label}${done ? ', bearbeitet' : ', offen'}${flagged ? ', markiert' : ''}`}
                >
                  {task.label}
                  {flagged && (
                    <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-orange ring-2 ring-surface" aria-hidden />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3 border-t border-separator pt-2.5 text-[11px] text-label-3">
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-fill-3" /> offen</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-blue/25" /> bearbeitet</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-orange" /> markiert</span>
      </div>
    </div>
  )
}

// ---------- Teil 1: Ganze Sätze auf Koreanisch ----------

function Part1TaskBody({
  question,
  value,
  inputMode,
  onChange,
}: {
  question: string
  value: string
  inputMode: ExamInputMode
  onChange: (val: string) => void
}) {
  const [writerSeed, setWriterSeed] = useState(0)
  const [editingWrite, setEditingWrite] = useState(() => !value.trim())

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-fill-4 p-4 text-center">
        <p lang="ko" className="text-2xl font-bold sm:text-3xl">{question}</p>
      </div>

      {inputMode === 'keyboard' ? (
        <textarea
          lang="ko"
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Antwort als ganzen Satz auf Koreanisch eingeben …"
          className="input text-lg font-medium"
          autoComplete="off"
          spellCheck={false}
        />
      ) : (
        <div className="space-y-3">
          {value.trim() && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue/30 bg-blue/10 px-4 py-3">
              <p className="text-sm">
                <span className="text-label-2">gelesen: </span>
                <b lang="ko" className="text-lg font-semibold text-label">{value}</b>
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-soft !min-h-8 !px-3 !py-1 text-xs"
                  onClick={() => {
                    setWriterSeed((s) => s + 1)
                    setEditingWrite(true)
                  }}
                >
                  <RotateCcw size={13} /> Neu schreiben
                </button>
                <button
                  type="button"
                  className="btn-soft !min-h-8 !px-3 !py-1 text-xs text-red"
                  onClick={() => {
                    onChange('')
                    setWriterSeed((s) => s + 1)
                    setEditingWrite(true)
                  }}
                >
                  Löschen
                </button>
              </div>
            </div>
          )}
          {(editingWrite || !value.trim()) && (
            <SentenceWriter
              key={writerSeed}
              expected=""
              submitLabel="Übernehmen"
              onSubmit={(r) => {
                onChange(r.text.trim())
                if (r.text.trim()) setEditingWrite(false)
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}

// ---------- Teil 2: Satz mit 예요 / 이에요 ----------

function Part2TaskBody({
  stem,
  value,
  inputMode,
  onChange,
}: {
  stem: string
  value: string
  inputMode: ExamInputMode
  onChange: (val: string) => void
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-fill-4 p-5 text-center">
        <p lang="ko" className="text-2xl font-bold leading-relaxed sm:text-3xl">
          {stem}
          <span className="mx-1 inline-flex min-w-20 items-center justify-center rounded-xl border-2 border-dashed border-blue bg-blue/10 px-3 py-0.5 text-xl font-bold text-blue sm:text-2xl">
            {value.trim() || '___'}
          </span>
          .
        </p>
      </div>

      {inputMode === 'keyboard' ? (
        <div className="mx-auto max-w-sm space-y-2">
          <input
            type="text"
            lang="ko"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="예요 oder 이에요 …"
            className="input text-center text-xl font-semibold"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
      ) : (
        <ExamGapPad
          value={value}
          hint="Schreibe 예요 oder 이에요 ins Feld"
          onChange={onChange}
        />
      )}
    </div>
  )
}

// ---------- Teil 3: Lückensatz mit 1–2 Partikeln ----------

function Part3TaskBody({
  ko,
  values,
  activeGap,
  onSelectGap,
  inputMode,
  onChangeGap,
}: {
  ko: string
  values: string[]
  activeGap: number
  onSelectGap: (idx: number) => void
  inputMode: ExamInputMode
  onChangeGap: (idx: number, val: string) => void
}) {
  const parsed = useMemo(() => parseSentence(ko), [ko])
  const gapCount = parsed.gaps.length
  const safeGap = Math.min(activeGap, Math.max(0, gapCount - 1))
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  const selectGap = (gIdx: number) => {
    onSelectGap(gIdx)
    if (inputMode === 'keyboard') {
      requestAnimationFrame(() => inputRefs.current[gIdx]?.focus())
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-fill-4 p-5 text-center">
        <p lang="ko" className="text-2xl font-semibold leading-[2.8rem] sm:text-3xl sm:leading-[3.2rem]">
          {parsed.parts.map((part, k) => {
            if ('text' in part) return <span key={k}>{part.text}</span>
            const gIdx = part.gap
            const val = (values[gIdx] ?? '').trim()
            const isSelected = gIdx === safeGap
            return (
              <button
                key={k}
                type="button"
                onClick={() => selectGap(gIdx)}
                className={`mx-1 inline-flex min-w-14 items-center justify-center rounded-xl border-2 px-2.5 py-0.5 align-baseline text-lg font-bold transition sm:text-xl ${
                  isSelected
                    ? 'border-blue bg-blue/15 text-blue ring-2 ring-blue/25'
                    : val
                      ? 'border-blue/40 bg-surface text-label'
                      : 'border-dashed border-separator bg-surface text-label-3'
                }`}
                aria-label={`Lücke ${gIdx + 1}${val ? `: ${val}` : ' (leer)'}`}
              >
                {val || `(${gIdx + 1})`}
              </button>
            )
          })}
        </p>
      </div>

      {gapCount > 1 && inputMode === 'write' && (
        <div className="flex justify-center gap-2">
          {parsed.gaps.map((_, gIdx) => {
            const val = (values[gIdx] ?? '').trim()
            return (
              <button
                key={gIdx}
                type="button"
                onClick={() => onSelectGap(gIdx)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  safeGap === gIdx ? 'bg-blue text-white' : 'bg-fill-3 text-label-2 hover:bg-fill-2'
                }`}
              >
                Lücke {gIdx + 1}{val ? `: ${val}` : ''}
              </button>
            )
          })}
        </div>
      )}

      {inputMode === 'keyboard' ? (
        <div className={`mx-auto grid max-w-lg gap-3 ${gapCount > 1 ? 'sm:grid-cols-2' : 'max-w-xs'}`}>
          {parsed.gaps.map((g, gIdx) => (
            <label key={gIdx} className="block space-y-1">
              <span className="block text-center text-xs font-medium text-label-2">
                {gapCount > 1 ? `Lücke ${gIdx + 1}` : 'Partikel'}{g.noun ? ` (nach „${g.noun}“)` : ''}
              </span>
              <input
                ref={(el) => { inputRefs.current[gIdx] = el }}
                type="text"
                lang="ko"
                value={values[gIdx] ?? ''}
                onFocus={() => onSelectGap(gIdx)}
                onChange={(e) => onChangeGap(gIdx, e.target.value)}
                placeholder="Partikel …"
                className="input text-center text-xl font-semibold"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </label>
          ))}
        </div>
      ) : (
        <ExamGapPad
          key={safeGap}
          value={values[safeGap] ?? ''}
          hint={
            parsed.gaps[safeGap]?.noun
              ? `Lücke ${gapCount > 1 ? `${safeGap + 1} ` : ''}nach „${parsed.gaps[safeGap].noun}“ – Partikel schreiben`
              : 'Partikel ins Feld schreiben'
          }
          onChange={(val) => {
            onChangeGap(safeGap, val)
            if (val && safeGap + 1 < gapCount && !(values[safeGap + 1] ?? '').trim()) {
              onSelectGap(safeGap + 1)
            }
          }}
        />
      )}
    </div>
  )
}

// ---------- Teil 4: Übersetzen ins Deutsche ----------

function Part4TaskBody({
  ko,
  value,
  onChange,
}: {
  ko: string
  value: string
  onChange: (val: string) => void
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-fill-4 p-5 text-center">
        <p lang="ko" className="text-2xl font-bold leading-relaxed sm:text-3xl">{ko}</p>
      </div>
      <textarea
        lang="de"
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Deutsche Übersetzung eingeben …"
        className="input text-base sm:text-lg"
      />
    </div>
  )
}

// ---------- Neutrales Handschrift-Feld für Lücken (Teil 2 & Teil 3) ----------

function ExamGapPad({
  value,
  hint,
  onChange,
}: {
  value: string
  hint: string
  onChange: (val: string) => void
}) {
  const { settings } = useApp()
  const { toolsLeft } = useHandSide()
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokesRef = useRef<Stroke[]>([])
  const currentRef = useRef<Stroke | null>(null)
  const pointerRef = useRef<number | null>(null)
  const erasePointerRef = useRef<number | null>(null)

  const [size, setSize] = useState({ w: 400, h: 200 })
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState<string | null>(null)

  const redraw = useCallback(() => {
    const c = canvasRef.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const dpr = window.devicePixelRatio || 1
    const color = getComputedStyle(c).color || '#1c1c1e'
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = settings.strokeWidth * dpr
    for (const s of strokesRef.current) {
      if (s.length === 1) {
        ctx.beginPath()
        ctx.arc(s[0].x * dpr, s[0].y * dpr, (settings.strokeWidth * dpr) / 2, 0, Math.PI * 2)
        ctx.fill()
      } else if (s.length > 1) {
        ctx.beginPath()
        ctx.moveTo(s[0].x * dpr, s[0].y * dpr)
        for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x * dpr, s[i].y * dpr)
        ctx.stroke()
      }
    }
  }, [settings.strokeWidth])

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    c.width = Math.max(1, Math.round(size.w * dpr))
    c.height = Math.max(1, Math.round(size.h * dpr))
    redraw()
  }, [size, redraw])

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const stop = (e: TouchEvent) => e.preventDefault()
    c.addEventListener('touchstart', stop, { passive: false })
    c.addEventListener('touchmove', stop, { passive: false })
    return () => {
      c.removeEventListener('touchstart', stop)
      c.removeEventListener('touchmove', stop)
      document.documentElement.classList.remove('no-select')
    }
  }, [])

  const pos = (e: React.PointerEvent | PointerEvent): Pt => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }
  }

  const eraseAt = (p: Pt) => {
    const left = eraseStrokesAt(strokesRef.current, p, Math.max(10, settings.strokeWidth * 1.5))
    if (left.length !== strokesRef.current.length) {
      strokesRef.current = left
      setStrokeCount(left.length)
      redraw()
    }
  }

  const clearCanvas = () => {
    strokesRef.current = []
    setStrokeCount(0)
    setReadError(null)
    redraw()
  }

  const undoStroke = () => {
    strokesRef.current = strokesRef.current.slice(0, -1)
    setStrokeCount(strokesRef.current.length)
    redraw()
  }

  const recognize = async () => {
    if (!strokesRef.current.length || reading) return
    setReading(true)
    setReadError(null)
    const text = await readNeutralHandwriting(strokesRef.current, {
      apiKey: settings.geminiApiKey,
      model: settings.geminiModel,
      lineWidth: settings.strokeWidth,
    })
    setReading(false)
    if (!text) {
      setReadError('Schrift konnte nicht erkannt werden – bitte deutlicher schreiben oder tippen.')
      return
    }
    playSound('tap')
    clearCanvas()
    onChange(text)
  }

  return (
    <div className="space-y-2.5">
      {value.trim() && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue/30 bg-blue/10 px-4 py-2.5">
          <p className="text-sm">
            <span className="text-label-2">gelesen: </span>
            <b lang="ko" className="text-xl font-bold text-label">{value}</b>
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs text-label-2">Neu ins Feld schreiben überschreibt</span>
            <button
              type="button"
              className="btn-soft !min-h-8 !px-3 !py-1 text-xs text-red"
              onClick={() => {
                clearCanvas()
                onChange('')
              }}
            >
              Löschen
            </button>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-label-2">{hint}</p>

      <RailRow
        rail={
          <>
            <RailButton onClick={undoStroke} disabled={!strokeCount || reading} label="Letzten Strich rückgängig">
              <Undo2 size={18} />
            </RailButton>
            <RailButton on={erasing} onClick={() => setErasing((v) => !v)} disabled={reading} label="Strich-Radierer">
              <Eraser size={18} />
            </RailButton>
            <RailButton onClick={() => { clearCanvas(); setErasing(false) }} disabled={!strokeCount || reading} label="Feld leeren">
              <Trash2 size={18} />
            </RailButton>
          </>
        }
      >
        <div
          ref={wrapRef}
          className="no-select relative h-48 overflow-hidden rounded-2xl border border-separator bg-surface shadow-inner"
        >
          <div aria-hidden className="pointer-events-none absolute inset-x-4 top-1/2 border-t border-dashed border-separator" />
          <canvas
            ref={canvasRef}
            className={`absolute inset-0 h-full w-full text-label ${erasing ? 'cursor-cell' : 'cursor-crosshair'}`}
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => {
              if (reading || pointerRef.current !== null) return
              if (erasing || isPenEraser(e)) {
                e.preventDefault()
                canvasRef.current!.setPointerCapture(e.pointerId)
                erasePointerRef.current = e.pointerId
                eraseAt(pos(e))
                return
              }
              if (e.pointerType === 'mouse' && e.button !== 0) return
              e.preventDefault()
              canvasRef.current!.setPointerCapture(e.pointerId)
              pointerRef.current = e.pointerId
              document.documentElement.classList.add('no-select')
              currentRef.current = [pos(e)]
              redraw()
            }}
            onPointerMove={(e) => {
              if (e.pointerId === erasePointerRef.current) {
                for (const ev of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) eraseAt(pos(ev))
                return
              }
              if (e.pointerId !== pointerRef.current || !currentRef.current) return
              e.preventDefault()
              const evs = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]
              for (const ev of evs) currentRef.current.push(pos(ev))
              const c = canvasRef.current!
              const ctx = c.getContext('2d')!
              const dpr = window.devicePixelRatio || 1
              const s = currentRef.current
              if (s.length >= 2) {
                ctx.strokeStyle = getComputedStyle(c).color || '#1c1c1e'
                ctx.lineCap = 'round'
                ctx.lineJoin = 'round'
                ctx.lineWidth = settings.strokeWidth * dpr
                ctx.beginPath()
                ctx.moveTo(s[s.length - 2].x * dpr, s[s.length - 2].y * dpr)
                ctx.lineTo(s[s.length - 1].x * dpr, s[s.length - 1].y * dpr)
                ctx.stroke()
              }
            }}
            onPointerUp={(e) => {
              if (e.pointerId === erasePointerRef.current) {
                erasePointerRef.current = null
                return
              }
              if (e.pointerId !== pointerRef.current) return
              pointerRef.current = null
              document.documentElement.classList.remove('no-select')
              if (currentRef.current) {
                strokesRef.current = [...strokesRef.current, currentRef.current]
                currentRef.current = null
                setStrokeCount(strokesRef.current.length)
              }
            }}
            onPointerCancel={() => {
              pointerRef.current = null
              erasePointerRef.current = null
              currentRef.current = null
              document.documentElement.classList.remove('no-select')
              redraw()
            }}
            onContextMenu={(e) => e.preventDefault()}
          />
          {reading && (
            <div className="absolute inset-0 grid place-items-center bg-surface/70 backdrop-blur-xs">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Loader2 size={16} className="animate-spin text-blue" /> Schrift wird gelesen …
              </span>
            </div>
          )}
        </div>
      </RailRow>

      {readError && <p className="text-center text-xs text-red">{readError}</p>}

      <div className={`flex items-center ${toolsLeft ? 'justify-start' : 'justify-end'}`}>
        <button
          type="button"
          className="btn-primary"
          disabled={!strokeCount || reading}
          onClick={() => void recognize()}
        >
          {reading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          Übernehmen
        </button>
      </div>
    </div>
  )
}

// ---------- Ergebnisansicht ----------

function ExamResultView({
  attempt,
  hasApiKey,
  regrading,
  onRetryGrade,
  onNewExam,
  onBack,
}: {
  attempt: ExamAttempt
  hasApiKey: boolean
  regrading: boolean
  onRetryGrade: () => void
  onNewExam: () => void
  onBack: () => void
}) {
  const { exam, answers, result: r } = attempt
  const pct = Math.round(r.percent)

  const partSummary = [
    { label: 'Teil 1 · Fragen', pts: r.aiGraded ? `${r.part1Points} / ${r.part1Max}` : 'offen' },
    { label: 'Teil 2 · 예요/이에요', pts: `${r.part2Points} / ${r.part2Max}` },
    { label: 'Teil 3 · Partikeln', pts: `${r.part3Points} / ${r.part3Max}` },
    { label: 'Teil 4 · Übersetzen', pts: r.aiGraded ? `${r.part4Points} / ${r.part4Max}` : 'offen' },
  ]

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-soft !min-h-9 !py-1 text-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Zurück
        </button>
        <button type="button" className="btn-primary !min-h-9 !py-1 text-sm" disabled={!hasApiKey} onClick={onNewExam}>
          <RotateCcw size={15} /> Neue Klausur
        </button>
      </div>

      {/* Hauptkarte mit Note, Bestehensstatus und Punkten */}
      <div className="card fade-up space-y-4 p-6 text-center">
        <p className="label">Klausur-Ergebnis</p>
        {r.aiGraded ? (
          <>
            <p className="text-6xl font-black tracking-tight tabular-nums">{r.note}</p>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-sm font-bold ${
                  r.passed ? 'bg-green/15 text-green' : 'bg-red/15 text-red'
                }`}
              >
                {r.passed ? <Check size={16} /> : <X size={16} />}
                {r.passed ? 'bestanden' : 'nicht bestanden'}
              </span>
            </div>
          </>
        ) : (
          <div className="space-y-3 rounded-2xl bg-orange/15 p-4 text-left">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-orange" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-label">Teil 1/4 noch nicht bewertet</p>
                <p className="mt-0.5 text-xs text-label-2">
                  {r.aiError || 'Die KI-Bewertung für Teil 1 und Teil 4 ist fehlgeschlagen.'} Teil 2 und Teil 3 wurden bereits gezählt ({r.part2Points + r.part3Points} / {r.part2Max + r.part3Max} Punkte).
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn-primary w-full sm:w-auto"
              disabled={!hasApiKey || regrading}
              onClick={onRetryGrade}
            >
              {regrading ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={16} />}
              Erneut bewerten
            </button>
          </div>
        )}

        <p className="text-lg font-semibold tabular-nums">
          {r.totalPoints} / {r.maxPoints} Punkte · {pct} %
        </p>

        <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4">
          {partSummary.map((p) => (
            <div key={p.label} className="rounded-2xl bg-fill-4 p-3 text-center">
              <p className="text-base font-bold tabular-nums">{p.pts}</p>
              <p className="text-xs text-label-2">{p.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Teil 1 Details */}
      <Group title="Teil 1 – Antworten auf Koreanisch" bare className="card divide-y divide-separator overflow-hidden">
        {exam.part1.map((item, i) => {
          const g = r.part1?.[i]
          const given = (answers.part1[i] ?? '').trim()
          return (
            <div key={i} className="space-y-1.5 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">
                  <span className="mr-1.5 text-label-3">1.{i + 1}</span>
                  <span lang="ko">{item.q}</span>
                </p>
                <PointBadge points={g ? g.points : null} max={2} />
              </div>
              <p>
                <span className="text-label-2">Deine Antwort: </span>
                <span lang="ko" className="font-medium">{given || '(keine Antwort)'}</span>
              </p>
              {g ? (
                <>
                  <p>
                    <span className="text-label-2">Musterlösung: </span>
                    <span lang="ko" className="font-medium text-green">{g.sample}</span>
                  </p>
                  {g.feedback && <p className="text-xs text-label-2">{g.feedback}</p>}
                </>
              ) : (
                <p className="text-xs text-orange">Teil 1/4 noch nicht bewertet.</p>
              )}
            </div>
          )
        })}
      </Group>

      {/* Teil 2 Details */}
      <Group title="Teil 2 – 예요 / 이에요" bare className="card divide-y divide-separator overflow-hidden">
        {r.part2.map((g, i) => (
          <div key={i} className="space-y-1 p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">
                <span className="mr-1.5 text-label-3">2.{i + 1}</span>
                <span lang="ko">{g.stem}___</span>
              </p>
              <PointBadge points={g.points} max={1} />
            </div>
            <p>
              <span className="text-label-2">Deine Antwort: </span>
              <span lang="ko" className={`font-medium ${g.ok ? 'text-green' : 'text-red'}`}>
                {g.given || '(leer)'}
              </span>
              {!g.ok && (
                <>
                  <span className="text-label-2"> · Lösung: </span>
                  <span lang="ko" className="font-semibold text-green">{g.expected}</span>
                </>
              )}
            </p>
            <p className="text-xs text-label-2">{g.feedback}</p>
          </div>
        ))}
      </Group>

      {/* Teil 3 Details */}
      <Group title="Teil 3 – Partikeln" bare className="card divide-y divide-separator overflow-hidden">
        {r.part3.map((row, i) => {
          const parsed = parseSentence(row.ko)
          return (
            <div key={i} className="space-y-1.5 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p lang="ko" className="font-semibold leading-relaxed">
                  <span className="mr-1.5 font-sans text-label-3">3.{i + 1}</span>
                  {parsed.parts.map((part, k) => {
                    if ('text' in part) return <span key={k}>{part.text}</span>
                    const gg = row.gaps[part.gap]
                    return (
                      <span
                        key={k}
                        className={`mx-0.5 rounded-md px-1.5 py-0.5 font-bold ${
                          gg.ok ? 'bg-green/15 text-green' : 'bg-red/15 text-red'
                        }`}
                      >
                        {gg.ok ? (gg.usedAlt ? gg.given.trim() : gg.expected) : `${gg.given || '∅'} → ${gg.expected}`}
                      </span>
                    )
                  })}
                </p>
                <PointBadge points={row.points} max={row.maxPoints} />
              </div>
              {row.gaps.map((gg, gIdx) => (
                <p key={gIdx} className="text-xs text-label-2">
                  {row.gaps.length > 1 && <b className="mr-1">Lücke {gIdx + 1}:</b>}
                  Deine Antwort: <span lang="ko" className="font-medium text-label">{gg.given || '(leer)'}</span>
                  {' · '}Lösung: <span lang="ko" className="font-semibold text-label">{gg.expected}</span>
                  {gg.accepted.length > 0 && <span lang="ko"> (auch: {gg.accepted.join(', ')})</span>}
                  {' — '}{gg.feedback}
                </p>
              ))}
            </div>
          )
        })}
      </Group>

      {/* Teil 4 Details */}
      <Group title="Teil 4 – Übersetzen ins Deutsche" bare className="card divide-y divide-separator overflow-hidden">
        {exam.part4.map((item, i) => {
          const g = r.part4?.[i]
          const given = (answers.part4[i] ?? '').trim()
          return (
            <div key={i} className="space-y-1.5 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">
                  <span className="mr-1.5 text-label-3">4.{i + 1}</span>
                  <span lang="ko">{item.ko}</span>
                </p>
                <PointBadge points={g ? g.points : null} max={2} />
              </div>
              <p>
                <span className="text-label-2">Deine Antwort: </span>
                <span className="font-medium">{given || '(keine Übersetzung)'}</span>
              </p>
              <p>
                <span className="text-label-2">Lösung: </span>
                <span className="font-medium text-green">{g?.sample || item.de}</span>
              </p>
              {g ? (
                g.feedback && <p className="text-xs text-label-2">{g.feedback}</p>
              ) : (
                <p className="text-xs text-orange">Teil 1/4 noch nicht bewertet.</p>
              )}
            </div>
          )
        })}
      </Group>

      <div className="flex flex-wrap justify-between gap-2 pb-4">
        <button type="button" className="btn-soft" onClick={onBack}>
          <ArrowLeft size={16} /> Zurück
        </button>
        <button type="button" className="btn-primary" disabled={!hasApiKey} onClick={onNewExam}>
          <RotateCcw size={16} /> Neue Klausur
        </button>
      </div>
    </div>
  )
}

function PointBadge({ points, max }: { points: number | null; max: number }) {
  if (points === null) {
    return (
      <span className="shrink-0 rounded-full bg-orange/15 px-2.5 py-0.5 text-xs font-semibold text-orange">
        offen
      </span>
    )
  }
  if (points >= max) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-green">
        <Check size={13} /> {points}/{max}
      </span>
    )
  }
  if (points > 0) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-orange">
        Teilpunkte · {points}/{max}
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-red">
      <X size={13} /> 0/{max}
    </span>
  )
}
