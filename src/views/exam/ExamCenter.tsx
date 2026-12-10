import { seenOnly } from '../../lib/seen'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  Clock,
  Eraser,
  Flag,
  KeyRound,
  Keyboard,
  Loader2,
  PenLine,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { HangulCanvas, type HangulCanvasHandle } from '../../components/HangulCanvas'
import { HangulKeyboard, useDubeolsikInput } from '../../components/HangulKeyboard'
import {
  Badge,
  Button,
  Card,
  IconButton,
  List,
  ListRow,
  ProgressBar,
  SegmentedControl,
  useConfirm,
} from '../../components/ui'
import { useActiveTest } from '../../lib/activeTest'
import { aiRouter } from '../../lib/aiRouter'
import { generateExam } from '../../lib/exam/generate'
import {
  applySelfGrades,
  emptyAnswers,
  gradeExam,
  isAnswered,
  parseErrorAnswer,
} from '../../lib/exam/grade'
import {
  CUSTOM_DURATIONS,
  EXAM_PROFILES,
  pointsPerTask,
  resolveExamConfig,
  type CustomDuration,
} from '../../lib/exam/profiles'
import {
  formatExamTimer,
  loadActiveExam,
  loadExamHistory,
  loadExamInputMode,
  saveActiveExam,
  saveExamAttempt,
  saveExamInputMode,
  subscribeExamStorage,
  updateExamAttempt,
  type ExamInputMode,
} from '../../lib/exam/storage'
import {
  CONJUGATION_FORM_LABELS,
  EXAM_TOPICS,
  TOPIC_LABELS,
  maxPointsOf,
  type ActiveExamState,
  type ExamAttempt,
  type ExamProfileId,
  type ExamTask,
  type ExamTopic,
  type TaskGrade,
} from '../../lib/exam/types'
import { activeOnly } from '../../lib/folders'
import { readLine } from '../../lib/ink'
import { navigate } from '../../lib/route'
import { playSound } from '../../lib/sounds'
import { useApp } from '../../store'

type ExamPhase = 'start' | 'creating' | 'running' | 'grading' | 'result'

const PROFILE_ORDER: readonly ExamProfileId[] = ['midterm', 'final', 'custom']

/** Neutrale Handschrifterkennung für die Klausur (kein Zielwort, keine Richtig/Falsch-Wertung). */
async function readNeutralInk(canvas: HangulCanvasHandle, lineWidth: number): Promise<string> {
  const strokes = canvas.getStrokes()
  if (!strokes.length) return ''
  const readWithAi = aiRouter.hasKey()
    ? async (pngBase64: string, _expected: string, timeoutMs: number): Promise<string> => {
        const res = await aiRouter.json<{ recognizedText?: string }>(
          'fastVision',
          [
            {
              text:
                'Das Bild zeigt handgeschriebenes koreanisches Hangul aus einer Klausur. ' +
                'Lies exakt die geschriebenen Hangul-Silben, ohne zu korrigieren oder zu raten. ' +
                'Gib niemals einzelne Jamo getrennt aus. Nichts lesbar: "".',
            },
            { inlineData: { mimeType: 'image/png', data: pngBase64 } },
          ],
          {
            type: 'OBJECT',
            properties: { recognizedText: { type: 'STRING' } },
            required: ['recognizedText'],
          },
          { timeoutMs, budgetMs: timeoutMs + 4000 },
        )
        return (res.data.recognizedText ?? '').trim()
      }
    : undefined

  const res = await readLine(strokes, { lineWidth, readWithAi })
  return res.text.trim()
}

export function ExamCenter() {
  const { words, folders, settings, updateSettings } = useApp()
  const confirm = useConfirm()
  const hasApiKey = Boolean(settings.geminiApiKey.trim())

  const activeVocab = useMemo(
    () => seenOnly(activeOnly(words, folders)).map((w) => ({ korean: w.korean, german: w.german })),
    [words, folders],
  )

  const [profile, setProfile] = useState<ExamProfileId>('midterm')
  const [customTopics, setCustomTopics] = useState<ExamTopic[]>([
    'intro',
    'copula',
    'particles',
    'translation',
  ])
  const [customDuration, setCustomDuration] = useState<CustomDuration>(60)

  const [active, setActive] = useState<ActiveExamState | null>(() => loadActiveExam())
  const [history, setHistory] = useState<ExamAttempt[]>(() => loadExamHistory())
  const [phase, setPhase] = useState<ExamPhase>(() => (loadActiveExam() ? 'running' : 'start'))
  const [createError, setCreateError] = useState<string | null>(null)
  const [selectedAttempt, setSelectedAttempt] = useState<ExamAttempt | null>(null)
  const [regrading, setRegrading] = useState(false)
  const [inputMode, setInputMode] = useState<ExamInputMode>(() => loadExamInputMode())
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    const cur = loadActiveExam()
    return cur ? Math.max(0, cur.startedAt + cur.durationMs - Date.now()) : 60 * 60_000
  })

  const submittingRef = useRef(false)
  const activeRef = useRef<ActiveExamState | null>(active)
  activeRef.current = active

  useEffect(() => {
    return subscribeExamStorage(() => {
      setHistory(loadExamHistory())
    })
  }, [])

  const config = useMemo(
    () =>
      resolveExamConfig(
        profile,
        profile === 'custom' ? { topics: customTopics, durationMin: customDuration } : undefined,
      ),
    [profile, customTopics, customDuration],
  )

  const estimatedTasks = useMemo(
    () => config.topics.reduce((sum, t) => sum + (config.counts[t] ?? 0), 0),
    [config],
  )
  const estimatedPoints = useMemo(
    () => config.topics.reduce((sum, t) => sum + (config.counts[t] ?? 0) * pointsPerTask(t), 0),
    [config],
  )

  const changeInputMode = (mode: ExamInputMode) => {
    setInputMode(mode)
    saveExamInputMode(mode)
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
    navigate('/lernen/klausur')

    try {
      const result = await gradeExam(snap.paper, snap.answers)
      const attempt: ExamAttempt = {
        id: snap.paper.id || `attempt-${Date.now().toString(36)}`,
        profile: snap.paper.profile,
        title: snap.paper.title,
        startedAt: snap.startedAt,
        finishedAt: Date.now(),
        paper: snap.paper,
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
  }, [])

  // Tab-Sperre während einer laufenden Klausur (nur „Lernen“ und „Einstellungen“ sind erlaubt)
  useActiveTest(
    phase === 'running' && active !== null,
    'Klausur',
    () => void submitExam(),
    ['lernen', 'einstellungen'],
  )

  // Rückwärts-Timer & automatische Abgabe bei Zeitablauf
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
    if (config.topics.length === 0) return
    setCreateError(null)
    setPhase('creating')
    try {
      const paper = await generateExam(config, { vocab: activeVocab })
      const nextState: ActiveExamState = {
        paper,
        answers: emptyAnswers(paper),
        flags: [],
        startedAt: Date.now(),
        durationMs: paper.durationMs,
        currentIndex: 0,
      }
      saveActiveExam(nextState)
      setActive(nextState)
      setRemainingMs(paper.durationMs)
      setSelectedAttempt(null)
      setPhase('running')
      playSound('on')
      window.scrollTo({ top: 0 })
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Die Klausur konnte gerade nicht erstellt werden.')
    }
  }

  const handleManualSubmit = async () => {
    if (!active) return
    const tasks = active.paper.tasks
    const doneCount = tasks.filter((t) => isAnswered(t, active.answers[t.id])).length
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

  const handleSelfGrade = (attempt: ExamAttempt, taskId: string, points: number) => {
    const nextResult = applySelfGrades(attempt.result, { [taskId]: points })
    const updatedAttempt: ExamAttempt = { ...attempt, result: nextResult }
    const nextHist = updateExamAttempt(updatedAttempt)
    setHistory(nextHist)
    setSelectedAttempt(updatedAttempt)
    playSound('tap')
  }

  const handleRetryAiGrade = async (attempt: ExamAttempt) => {
    if (!hasApiKey || regrading) return
    setRegrading(true)
    try {
      const result = await gradeExam(attempt.paper, attempt.answers)
      const updatedAttempt: ExamAttempt = { ...attempt, result }
      const nextHist = updateExamAttempt(updatedAttempt)
      setHistory(nextHist)
      setSelectedAttempt(updatedAttempt)
      if (result.aiGraded) playSound('success')
    } finally {
      setRegrading(false)
    }
  }

  const toggleCustomTopic = (topic: ExamTopic) => {
    setCustomTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic],
    )
  }

  // ---------- Phase: Erstellung ----------

  if (phase === 'creating') {
    return (
      <div className="space-y-4">
        {createError ? (
          <Card className="space-y-4 py-8 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-danger/15 text-danger">
              <AlertTriangle size={26} />
            </div>
            <h2 className="text-lg font-bold text-label">Klausur konnte nicht erstellt werden</h2>
            <p className="mx-auto max-w-md text-sm text-label-2">{createError}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Button variant="secondary" onClick={() => { setCreateError(null); setPhase('start') }}>
                Abbrechen
              </Button>
              <Button variant="primary" onClick={() => void startNewExam()}>
                <RotateCcw size={16} /> Nochmal versuchen
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="flex flex-col items-center gap-3 py-10 text-center">
            <Loader2 className="animate-spin text-accent" size={32} />
            <h2 className="text-lg font-bold text-label">Klausur wird zusammengestellt …</h2>
            <p className="max-w-md text-sm text-label-2">
              {hasApiKey
                ? 'Deterministische Aufgaben entstehen offline, freie Aufgaben über Gemini (mit Offline-Reserve).'
                : 'Alle Aufgaben werden offline aus dem Aufgaben-Pool zusammengestellt.'}
            </p>
          </Card>
        )}
      </div>
    )
  }

  // ---------- Phase: Auswertung läuft ----------

  if (phase === 'grading') {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <Loader2 className="animate-spin text-accent" size={32} />
        <h2 className="text-lg font-bold text-label">Klausur wird ausgewertet …</h2>
        <p className="max-w-md text-sm text-label-2">
          {hasApiKey
            ? 'Deterministische Teile werden direkt geprüft, freie Antworten von der KI bewertet.'
            : 'Deterministische Teile werden geprüft; freie Antworten stehen danach zur Selbstbewertung bereit.'}
        </p>
      </Card>
    )
  }

  // ---------- Phase: Laufende Klausur ----------

  if (phase === 'running' && active) {
    return (
      <RunningExamView
        state={active}
        remainingMs={remainingMs}
        inputMode={inputMode}
        onChangeInputMode={changeInputMode}
        onUpdate={updateActive}
        onSubmit={() => void handleManualSubmit()}
        keyboardLayout={settings.keyboardLayout}
        onKeyboardLayoutChange={(layout) => updateSettings({ keyboardLayout: layout })}
        handedness={settings.handedness}
        penOnly={settings.penOnlyMode}
        strokeWidth={settings.strokeWidth}
      />
    )
  }

  // ---------- Phase: Ergebnis ----------

  if (phase === 'result' && selectedAttempt) {
    return (
      <ExamResultView
        attempt={selectedAttempt}
        hasApiKey={hasApiKey}
        regrading={regrading}
        onSelfGrade={(taskId, pts) => handleSelfGrade(selectedAttempt, taskId, pts)}
        onRetryAiGrade={() => void handleRetryAiGrade(selectedAttempt)}
        onBack={() => {
          setSelectedAttempt(null)
          setPhase('start')
        }}
        onNewExam={() => {
          setSelectedAttempt(null)
          setPhase('start')
        }}
      />
    )
  }

  // ---------- Phase: Start / Profilwahl ----------

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex items-start gap-3.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden>
            <ClipboardCheck size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-label">Klausur-Simulation</h2>
            <p className="mt-0.5 text-sm text-label-2">
              Schreibe unter echten Prüfungsbedingungen: Rückwärts-Timer, gesperrte Tabs, keine Tipps, kein Vorlesen und keine Zwischenwertung.
            </p>
          </div>
        </div>

        {/* Profilwahl */}
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Klausur-Profil">
          {PROFILE_ORDER.map((id) => {
            const p = EXAM_PROFILES[id]
            const selected = profile === id
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  playSound('tap')
                  setProfile(id)
                }}
                className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                  selected
                    ? 'border-accent bg-accent-soft/60 ring-1 ring-accent'
                    : 'border-separator bg-surface-2/50 hover:bg-surface-2'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-label">{p.label}</span>
                  <Badge tone={selected ? 'accent' : 'neutral'}>{p.weeks}</Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-label-2">{p.description}</p>
                {id !== 'custom' && (
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-label-2">
                    <Clock size={13} aria-hidden /> {p.durationMin} Min.
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Custom-Optionen */}
        {profile === 'custom' && (
          <div className="space-y-4 rounded-2xl border border-separator bg-surface-2/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-label">Zeitlimit</p>
                <p className="text-xs text-label-2">Aufgabenanzahl skaliert mit der gewählten Dauer.</p>
              </div>
              <SegmentedControl<`${CustomDuration}`>
                label="Zeitlimit wählen"
                value={`${customDuration}`}
                onChange={(v) => setCustomDuration(Number(v) as CustomDuration)}
                options={CUSTOM_DURATIONS.map((d) => ({ value: `${d}` as `${CustomDuration}`, label: `${d} Min.` }))}
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-label">Themen auswählen</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {EXAM_TOPICS.map((topic) => {
                  const checked = customTopics.includes(topic)
                  return (
                    <label
                      key={topic}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition ${
                        checked
                          ? 'border-accent/60 bg-accent-soft/40 text-label'
                          : 'border-separator bg-surface text-label-2 hover:bg-surface-2'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCustomTopic(topic)}
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span className="flex-1 font-medium">{TOPIC_LABELS[topic].label}</span>
                      {checked && (
                        <span className="tabular-nums text-xs text-label-2">
                          {config.counts[topic] ?? 0} Aufg.
                        </span>
                      )}
                    </label>
                  )
                })}
              </div>
              {customTopics.length === 0 && (
                <p className="mt-2 text-xs text-danger">Bitte mindestens ein Thema auswählen.</p>
              )}
            </div>
          </div>
        )}

        {/* Zusammenfassung & Prüfungsbedingungen */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-separator bg-surface-2/50 px-4 py-3 text-xs text-label-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-label">{config.title}</span>
            <span className="tabular-nums">{config.durationMin} Min.</span>
            <span className="tabular-nums">{estimatedTasks} Aufgaben</span>
            <span className="tabular-nums">ca. {estimatedPoints} Punkte</span>
          </div>
          <span className="tabular-nums">
            Aktiver Wortschatz: {activeVocab.length} {activeVocab.length === 1 ? 'Wort' : 'Wörter'}
          </span>
        </div>

        {/* KI / Offline Hinweis */}
        {hasApiKey ? (
          <div className="flex items-center gap-2.5 rounded-2xl bg-accent-soft/60 px-4 py-3 text-xs text-label-2">
            <Sparkles size={15} className="shrink-0 text-accent" aria-hidden />
            <span>
              KI aktiv: Freie Aufgaben (Vorstellung &amp; Übersetzung) werden über Gemini erstellt und bewertet; alle anderen Teile laufen deterministisch offline.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warning/15 px-4 py-3 text-xs">
            <span className="flex items-center gap-2 text-label">
              <KeyRound size={15} className="shrink-0 text-warning" aria-hidden />
              Ohne Gemini-API-Key: Alle Aufgaben laufen offline (Reserve-Pool). Freie Antworten bewertest du nach der Abgabe selbst.
            </span>
            <button
              type="button"
              onClick={() => navigate('/einstellungen/ki')}
              className="font-semibold text-accent hover:underline"
            >
              API-Key einrichten →
            </button>
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={config.topics.length === 0}
          onClick={() => void startNewExam()}
        >
          <Play size={16} fill="currentColor" aria-hidden />
          Klausur starten
        </Button>
      </Card>

      {/* Verlauf (bis zu 20 Versuche) */}
      {history.length > 0 && (
        <List title={`Bisherige Klausuren (${history.length})`}>
          {history.map((att) => {
            const r = att.result
            const dateStr = new Date(att.finishedAt).toLocaleDateString('de-DE', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
            const badge = !r.complete ? (
              <Badge tone="warning">{r.pending} offen</Badge>
            ) : r.passed ? (
              <Badge tone="success">Note {r.note} · bestanden</Badge>
            ) : (
              <Badge tone="danger">Note {r.note} · nicht bestanden</Badge>
            )
            return (
              <ListRow
                key={att.id}
                title={att.title}
                subtitle={`${dateStr} · ${r.totalPoints} / ${r.maxPoints} Punkte (${Math.round(r.percent)} %)`}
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

function RunningExamView({
  state,
  remainingMs,
  inputMode,
  onChangeInputMode,
  onUpdate,
  onSubmit,
  keyboardLayout,
  onKeyboardLayoutChange,
  handedness,
  penOnly,
  strokeWidth,
}: {
  state: ActiveExamState
  remainingMs: number
  inputMode: ExamInputMode
  onChangeInputMode: (m: ExamInputMode) => void
  onUpdate: (fn: (prev: ActiveExamState) => ActiveExamState) => void
  onSubmit: () => void
  keyboardLayout: 'de' | 'en'
  onKeyboardLayoutChange: (l: 'de' | 'en') => void
  handedness: 'right' | 'left'
  penOnly: boolean
  strokeWidth: number
}) {
  const tasks = state.paper.tasks
  const safeIndex = Math.max(0, Math.min(tasks.length - 1, state.currentIndex))
  const task = tasks[safeIndex]

  const doneCount = useMemo(
    () => tasks.filter((t) => isAnswered(t, state.answers[t.id])).length,
    [tasks, state.answers],
  )

  const setIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(tasks.length - 1, idx))
    onUpdate((prev) => ({ ...prev, currentIndex: clamped }))
  }

  const setAnswer = (taskId: string, val: string) => {
    onUpdate((prev) => ({
      ...prev,
      answers: { ...prev.answers, [taskId]: val },
    }))
  }

  const toggleFlag = (taskId: string) => {
    playSound('tap')
    onUpdate((prev) => ({
      ...prev,
      flags: prev.flags.includes(taskId)
        ? prev.flags.filter((f) => f !== taskId)
        : [...prev.flags, taskId],
    }))
  }

  if (!task) return null

  const isFlagged = state.flags.includes(task.id)
  const answer = state.answers[task.id] ?? ''
  const topicInfo = TOPIC_LABELS[task.topic]
  const pts = maxPointsOf(task)
  const timerTone =
    remainingMs <= 60_000
      ? 'text-danger'
      : remainingMs <= 5 * 60_000
        ? 'text-warning'
        : 'text-label'

  const needsKoreanInput = !(task.kind === 'translate' && task.dir === 'ko-de')

  return (
    <div className="space-y-4">
      {/* Prüfungs-Kopfzeile */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-label-2">{state.paper.title}</p>
            <div className="mt-0.5 flex items-center gap-2">
              <Clock size={16} className={timerTone} aria-hidden />
              <span className={`tabular-nums text-xl font-bold ${timerTone}`}>
                {formatExamTimer(remainingMs)}
              </span>
              <span className="tabular-nums text-xs text-label-2">
                · {doneCount} / {tasks.length} bearbeitet
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {needsKoreanInput && (
              <SegmentedControl<ExamInputMode>
                label="Eingabeart"
                value={inputMode}
                onChange={onChangeInputMode}
                options={[
                  {
                    value: 'keyboard',
                    label: (
                      <span className="inline-flex items-center gap-1">
                        <Keyboard size={14} aria-hidden /> Tastatur
                      </span>
                    ),
                  },
                  {
                    value: 'write',
                    label: (
                      <span className="inline-flex items-center gap-1">
                        <PenLine size={14} aria-hidden /> Handschrift
                      </span>
                    ),
                  },
                ]}
              />
            )}
            <Button variant="primary" size="sm" onClick={onSubmit}>
              <Send size={14} aria-hidden /> Abgeben
            </Button>
          </div>
        </div>

        <ProgressBar value={doneCount} max={tasks.length} label="Bearbeitete Aufgaben" />

        {/* Aufgaben-Nummernleiste */}
        <div className="flex flex-wrap gap-1.5 pt-1" role="navigation" aria-label="Aufgabenauswahl">
          {tasks.map((t, i) => {
            const answered = isAnswered(t, state.answers[t.id])
            const flagged = state.flags.includes(t.id)
            const current = i === safeIndex
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={current ? 'step' : undefined}
                className={`relative grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-semibold tabular-nums transition ${
                  current
                    ? 'bg-accent text-white shadow-sm'
                    : answered
                      ? 'bg-success/15 text-success hover:bg-success/25'
                      : 'bg-surface-2 text-label-2 hover:bg-fill-2'
                }`}
              >
                {i + 1}
                {flagged && (
                  <span
                    className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-warning"
                    aria-label="Markiert"
                  />
                )}
              </button>
            )
          })}
        </div>
      </Card>

      {/* Aktuelle Aufgabe (keine Hilfen, kein Vorlesen, keine Zwischenwertung) */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              Aufgabe {safeIndex + 1} / {tasks.length}
            </Badge>
            <Badge tone="neutral">{topicInfo.label}</Badge>
            <span className="tabular-nums text-xs text-label-2">
              {pts} {pts === 1 ? 'Punkt' : 'Punkte'}
            </span>
          </div>
          <Button
            variant={isFlagged ? 'secondary' : 'plain'}
            size="sm"
            onClick={() => toggleFlag(task.id)}
            aria-pressed={isFlagged}
          >
            <Flag size={14} className={isFlagged ? 'text-warning' : ''} aria-hidden />
            {isFlagged ? 'Markiert' : 'Merken'}
          </Button>
        </div>

        <p className="text-sm text-label-2">{topicInfo.instruction}</p>

        <TaskBody
          key={task.id}
          task={task}
          value={answer}
          onChange={(v) => setAnswer(task.id, v)}
          inputMode={inputMode}
          keyboardLayout={keyboardLayout}
          onKeyboardLayoutChange={onKeyboardLayoutChange}
          handedness={handedness}
          penOnly={penOnly}
          strokeWidth={strokeWidth}
          onNext={() => {
            if (safeIndex < tasks.length - 1) setIndex(safeIndex + 1)
          }}
        />

        <div className="flex items-center justify-between gap-3 border-t border-separator pt-4">
          <Button
            variant="secondary"
            disabled={safeIndex === 0}
            onClick={() => setIndex(safeIndex - 1)}
          >
            <ArrowLeft size={16} aria-hidden /> Zurück
          </Button>
          {safeIndex < tasks.length - 1 ? (
            <Button variant="primary" onClick={() => setIndex(safeIndex + 1)}>
              Weiter <ArrowRight size={16} aria-hidden />
            </Button>
          ) : (
            <Button variant="primary" onClick={onSubmit}>
              <Send size={16} aria-hidden /> Klausur abgeben
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}

// ---------- Aufgaben-Eingabe je Typ ----------

function TaskBody({
  task,
  value,
  onChange,
  inputMode,
  keyboardLayout,
  onKeyboardLayoutChange,
  handedness,
  penOnly,
  strokeWidth,
  onNext,
}: {
  task: ExamTask
  value: string
  onChange: (val: string) => void
  inputMode: ExamInputMode
  keyboardLayout: 'de' | 'en'
  onKeyboardLayoutChange: (l: 'de' | 'en') => void
  handedness: 'right' | 'left'
  penOnly: boolean
  strokeWidth: number
  onNext: () => void
}) {
  if (task.kind === 'copula') {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-surface-2/60 p-4 text-center text-xl font-semibold text-label" lang="ko">
          {task.stem}
          <span className="mx-1 inline-block min-w-16 border-b-2 border-accent px-2 text-accent">
            {value || '___'}
          </span>
          .
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {(['예요', '이에요'] as const).map((opt) => (
            <Button
              key={opt}
              variant={value === opt ? 'primary' : 'secondary'}
              size="lg"
              onClick={() => {
                playSound('tap')
                onChange(opt)
              }}
              lang="ko"
            >
              {opt}
            </Button>
          ))}
        </div>
      </div>
    )
  }

  if (task.kind === 'error') {
    const parsed = parseErrorAnswer(value)
    const setToken = (idx: number) => {
      playSound('tap')
      onChange(`${idx}|${parsed.text}`)
    }
    const setCorrection = (text: string) => {
      onChange(`${parsed.index ?? ''}|${text}`)
    }
    return (
      <div className="space-y-4">
        <div className="space-y-2 rounded-2xl bg-surface-2/60 p-4">
          <p className="text-xs text-label-2">1. Tippe das fehlerhafte Wort an:</p>
          <div className="flex flex-wrap gap-2" lang="ko">
            {task.tokens.map((tok, i) => {
              const selected = parsed.index === i
              return (
                <button
                  key={`${i}-${tok}`}
                  type="button"
                  onClick={() => setToken(i)}
                  className={`min-h-11 rounded-xl border px-3.5 py-2 text-lg font-semibold transition ${
                    selected
                      ? 'border-danger bg-danger/15 text-danger'
                      : 'border-separator bg-surface text-label hover:bg-fill-3'
                  }`}
                >
                  {tok}
                </button>
              )
            })}
          </div>
          <p className="pt-1 text-xs text-label-2">Bedeutung: {task.de}</p>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-label-2">2. Korrektes Wort auf Koreanisch:</p>
          <KoreanAnswerInput
            value={parsed.text}
            onChange={setCorrection}
            placeholder="Korrigiertes Wort eingeben …"
            inputMode={inputMode}
            keyboardLayout={keyboardLayout}
            onKeyboardLayoutChange={onKeyboardLayoutChange}
            handedness={handedness}
            penOnly={penOnly}
            strokeWidth={strokeWidth}
            onEnter={onNext}
          />
        </div>
      </div>
    )
  }

  if (task.kind === 'translate' && task.dir === 'ko-de') {
    return (
      <div className="space-y-4">
        <div className="space-y-1 rounded-2xl bg-surface-2/60 p-4">
          <Badge tone="neutral">Koreanisch → Deutsch</Badge>
          <p className="pt-1 text-xl font-semibold text-label" lang="ko">
            {task.prompt}
          </p>
        </div>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          placeholder="Deutsche Übersetzung eingeben …"
          className="w-full rounded-2xl border border-separator bg-surface p-3.5 text-base text-label placeholder:text-label-3 focus:border-accent focus:outline-none"
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {task.kind === 'free-ko' && (
        <div className="rounded-2xl bg-surface-2/60 p-4">
          <p className="text-xl font-semibold text-label" lang="ko">
            {task.q}
          </p>
        </div>
      )}

      {task.kind === 'particle' && (
        <div className="space-y-2 rounded-2xl bg-surface-2/60 p-4">
          <p className="text-xl font-semibold leading-relaxed text-label" lang="ko">
            {task.before}
            <span className="font-bold text-accent">{task.noun}</span>
            <span className="mx-1 inline-block min-w-12 border-b-2 border-accent px-1.5 text-center text-accent">
              {value || '___'}
            </span>
            {task.after}
          </p>
          {task.hint && <p className="text-xs text-label-2">Hinweis: {task.hint}</p>}
          <div className="pt-1">
            <Button
              variant={value === 'Ø' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                playSound('tap')
                onChange('Ø')
              }}
            >
              Ø (keine Partikel)
            </Button>
          </div>
        </div>
      )}

      {task.kind === 'translate' && task.dir === 'de-ko' && (
        <div className="space-y-1 rounded-2xl bg-surface-2/60 p-4">
          <Badge tone="neutral">Deutsch → Koreanisch</Badge>
          <p className="pt-1 text-lg font-semibold text-label">{task.prompt}</p>
        </div>
      )}

      {task.kind === 'conjugation' && (
        <div className="space-y-1.5 rounded-2xl bg-surface-2/60 p-4">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-bold text-label" lang="ko">
              {task.lemma}
            </span>
            <span className="text-sm text-label-2">({task.de})</span>
          </div>
          <p className="text-sm font-medium text-accent">
            Gesuchte Form: {CONJUGATION_FORM_LABELS[task.form]}
          </p>
        </div>
      )}

      {task.kind === 'negation' && (
        <div className="space-y-1.5 rounded-2xl bg-surface-2/60 p-4">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-bold text-label" lang="ko">
              {task.lemma}
            </span>
            <span className="text-sm text-label-2">({task.de})</span>
          </div>
          <p className="text-sm font-medium text-accent">
            Verneinung mit <span lang="ko" className="font-bold">{task.neg === 'an' ? '안' : '못'}</span>{' '}
            ({task.neg === 'an' ? 'nicht tun / nicht sein' : 'nicht können'})
          </p>
        </div>
      )}

      {task.kind === 'gap' && (
        <div className="space-y-1.5 rounded-2xl bg-surface-2/60 p-4">
          <p className="text-xl font-semibold text-label" lang="ko">
            {task.before}
            <span className="mx-1 inline-block min-w-12 border-b-2 border-accent px-1.5 text-center text-accent">
              {value || '___'}
            </span>
            {task.after}
          </p>
          <p className="text-xs text-label-2">{task.de}</p>
        </div>
      )}

      {task.kind === 'pronunciation' && (
        <div className="space-y-1 rounded-2xl bg-surface-2/60 p-4 text-center">
          <p className="text-3xl font-bold tracking-wide text-label" lang="ko">
            {task.word}
          </p>
          <p className="text-xs text-label-2">Aussprache in Hangul ohne Klammern eingeben</p>
        </div>
      )}

      <KoreanAnswerInput
        value={value}
        onChange={onChange}
        placeholder={
          task.kind === 'free-ko' || task.kind === 'translate'
            ? 'Antwort auf Koreanisch eingeben …'
            : 'Koreanische Antwort eingeben …'
        }
        multiline={task.kind === 'free-ko' || task.kind === 'translate'}
        inputMode={inputMode}
        keyboardLayout={keyboardLayout}
        onKeyboardLayoutChange={onKeyboardLayoutChange}
        handedness={handedness}
        penOnly={penOnly}
        strokeWidth={strokeWidth}
        onEnter={task.kind === 'free-ko' || task.kind === 'translate' ? undefined : onNext}
      />
    </div>
  )
}

// ---------- Koreanische Eingabe (2-Set-Tastatur oder Handschrift) ----------

function KoreanAnswerInput({
  value,
  onChange,
  placeholder,
  multiline = false,
  inputMode,
  keyboardLayout,
  onKeyboardLayoutChange,
  handedness,
  penOnly,
  strokeWidth,
  onEnter,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  multiline?: boolean
  inputMode: ExamInputMode
  keyboardLayout: 'de' | 'en'
  onKeyboardLayoutChange: (l: 'de' | 'en') => void
  handedness: 'right' | 'left'
  penOnly: boolean
  strokeWidth: number
  onEnter?: () => void
}) {
  const [kbOpen, setKbOpen] = useState(false)
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const [erasing, setErasing] = useState(false)
  const [strokeCount, setStrokeCount] = useState(0)
  const [readingInk, setReadingInk] = useState(false)
  const [inkNote, setInkNote] = useState('')

  const dubeolsik = useDubeolsikInput({
    value,
    onChange,
    enabled: true,
    multiline,
    onEnter,
  })

  const recognizeCanvas = async () => {
    const c = canvasRef.current
    if (!c || strokeCount === 0 || readingInk) return
    setReadingInk(true)
    setInkNote('')
    try {
      const recognized = await readNeutralInk(c, strokeWidth)
      if (recognized) {
        onChange(value ? `${value} ${recognized}` : recognized)
        c.clear()
        setStrokeCount(0)
        playSound('tap')
      } else {
        setInkNote('Schrift konnte nicht gelesen werden – bitte deutlicher schreiben oder eintippen.')
      }
    } finally {
      setReadingInk(false)
    }
  }

  return (
    <div className="space-y-3">
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={dubeolsik.onKeyDown}
          onBlur={dubeolsik.onBlur}
          rows={2}
          lang="ko"
          placeholder={placeholder}
          className="w-full rounded-2xl border border-separator bg-surface p-3.5 text-lg text-label placeholder:text-label-3 focus:border-accent focus:outline-none"
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={dubeolsik.onKeyDown}
          onBlur={dubeolsik.onBlur}
          lang="ko"
          placeholder={placeholder}
          className="min-h-12 w-full rounded-2xl border border-separator bg-surface px-4 py-2.5 text-lg text-label placeholder:text-label-3 focus:border-accent focus:outline-none"
        />
      )}

      {inputMode === 'keyboard' ? (
        <HangulKeyboard
          layout={keyboardLayout}
          onLayoutChange={onKeyboardLayoutChange}
          onInputJamo={dubeolsik.inputJamo}
          onBackspace={dubeolsik.backspace}
          onSpace={dubeolsik.space}
          onEnter={onEnter}
          open={kbOpen}
          onOpenChange={setKbOpen}
        />
      ) : (
        <div className="space-y-2 rounded-2xl border border-separator bg-surface-2/40 p-3">
          <div className="h-44 w-full">
            <HangulCanvas
              ref={canvasRef}
              background="hangul"
              syllableCount={multiline ? 5 : 3}
              handedness={handedness}
              penOnly={penOnly}
              strokeWidth={strokeWidth}
              erasing={erasing}
              onErasingChange={setErasing}
              onStrokeCountChange={setStrokeCount}
              className="h-full w-full"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <IconButton
                label="Rückgängig"
                variant="secondary"
                disabled={strokeCount === 0}
                onClick={() => canvasRef.current?.undo()}
              >
                <Undo2 size={16} />
              </IconButton>
              <IconButton
                label="Radierer"
                variant={erasing ? 'primary' : 'secondary'}
                onClick={() => setErasing((e) => !e)}
              >
                <Eraser size={16} />
              </IconButton>
              <IconButton
                label="Zeichenfeld leeren"
                variant="secondary"
                disabled={strokeCount === 0}
                onClick={() => canvasRef.current?.clear()}
              >
                <Trash2 size={16} />
              </IconButton>
            </div>
            <Button
              variant="primary"
              size="sm"
              loading={readingInk}
              disabled={strokeCount === 0}
              onClick={() => void recognizeCanvas()}
            >
              Handschrift übernehmen
            </Button>
          </div>
          {inkNote && <p className="text-xs text-warning">{inkNote}</p>}
        </div>
      )}
    </div>
  )
}

// ---------- Auswertung ----------

function ExamResultView({
  attempt,
  hasApiKey,
  regrading,
  onSelfGrade,
  onRetryAiGrade,
  onBack,
  onNewExam,
}: {
  attempt: ExamAttempt
  hasApiKey: boolean
  regrading: boolean
  onSelfGrade: (taskId: string, points: number) => void
  onRetryAiGrade: () => void
  onBack: () => void
  onNewExam: () => void
}) {
  const [filter, setFilter] = useState<'all' | 'issues'>('all')
  const r = attempt.result
  const taskById = useMemo(
    () => new Map(attempt.paper.tasks.map((t) => [t.id, t])),
    [attempt.paper.tasks],
  )

  const visibleItems = useMemo(
    () =>
      filter === 'all'
        ? r.items
        : r.items.filter((it) => it.points === null || it.points < it.max),
    [r.items, filter],
  )

  const dateStr = new Date(attempt.finishedAt).toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="space-y-5">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-label-2">
              {attempt.title} · {dateStr}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="tabular-nums text-4xl font-black tracking-tight text-label">
                {r.note}
              </span>
              {!r.complete ? (
                <Badge tone="warning">
                  Vorläufig · {r.pending} {r.pending === 1 ? 'Aufgabe offen' : 'Aufgaben offen'}
                </Badge>
              ) : r.passed ? (
                <Badge tone="success">
                  <Check size={12} aria-hidden /> Bestanden
                </Badge>
              ) : (
                <Badge tone="danger">
                  <X size={12} aria-hidden /> Nicht bestanden
                </Badge>
              )}
            </div>
            <p className="mt-1 tabular-nums text-sm text-label-2">
              {r.totalPoints} von {r.maxPoints} Punkten ({Math.round(r.percent)} %)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden /> Übersicht
            </Button>
            <Button variant="primary" size="sm" onClick={onNewExam}>
              <Play size={14} fill="currentColor" aria-hidden /> Neue Klausur
            </Button>
          </div>
        </div>

        {/* Hinweis bei fehlender KI / Selbstbewertung */}
        {(r.aiError || r.pending > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warning/15 px-4 py-3 text-xs">
            <span className="text-label">
              {r.aiError ?? 'Einige freie Aufgaben warten noch auf deine Selbstbewertung weiter unten.'}
            </span>
            {hasApiKey && !r.aiGraded && (
              <Button variant="secondary" size="sm" loading={regrading} onClick={onRetryAiGrade}>
                <Sparkles size={14} aria-hidden /> Mit KI bewerten
              </Button>
            )}
          </div>
        )}

        {/* Punkte nach Thema */}
        {r.byTopic.length > 0 && (
          <div className="space-y-2.5 border-t border-separator pt-4">
            <p className="text-xs font-semibold text-label-2">Ergebnis nach Themen</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {r.byTopic.map((ts) => {
                const pct = ts.max > 0 ? Math.round((ts.points / ts.max) * 100) : 0
                return (
                  <div key={ts.topic} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-label">{TOPIC_LABELS[ts.topic].label}</span>
                      <span className="tabular-nums text-label-2">
                        {ts.points} / {ts.max} ({pct} %)
                      </span>
                    </div>
                    <ProgressBar
                      value={ts.points}
                      max={ts.max}
                      tone={pct >= 75 ? 'success' : pct >= 50 ? 'warning' : 'danger'}
                      label={TOPIC_LABELS[ts.topic].label}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Filter & Aufgabenliste */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-label">Aufgaben im Detail</h3>
        <SegmentedControl<'all' | 'issues'>
          label="Aufgaben filtern"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Alle (${r.items.length})` },
            {
              value: 'issues',
              label: `Fehler & Offen (${r.items.filter((i) => i.points === null || i.points < i.max).length})`,
            },
          ]}
        />
      </div>

      <div className="space-y-3">
        {visibleItems.map((item) => {
          const task = taskById.get(item.taskId)
          const idx = attempt.paper.tasks.findIndex((t) => t.id === item.taskId)
          return (
            <ResultItemCard
              key={item.taskId}
              index={idx + 1}
              task={task}
              grade={item}
              onSelfGrade={(pts) => onSelfGrade(item.taskId, pts)}
            />
          )
        })}
      </div>
    </div>
  )
}

function ResultItemCard({
  index,
  task,
  grade,
  onSelfGrade,
}: {
  index: number
  task: ExamTask | undefined
  grade: TaskGrade
  onSelfGrade: (points: number) => void
}) {
  const tone =
    grade.points === null
      ? 'warning'
      : grade.points === grade.max
        ? 'success'
        : grade.points > 0
          ? 'warning'
          : 'danger'

  const canSelfGrade = grade.method === 'pending' || grade.method === 'self'

  return (
    <Card className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums text-xs font-bold text-label-2">#{index}</span>
          <Badge tone="neutral">{TOPIC_LABELS[grade.topic].label}</Badge>
          {grade.method === 'ai' && <Badge tone="accent">KI</Badge>}
          {grade.method === 'self' && <Badge tone="neutral">Selbstbewertet</Badge>}
        </div>
        <Badge tone={tone}>
          {grade.points === null ? 'Selbst bewerten' : `${grade.points} / ${grade.max} Pkt.`}
        </Badge>
      </div>

      {task && <p className="text-sm font-medium text-label">{describeTaskPrompt(task)}</p>}

      <div className="grid gap-2 rounded-xl bg-surface-2/50 p-3 text-sm sm:grid-cols-2">
        <div>
          <span className="block text-xs text-label-2">Deine Antwort</span>
          <span className="font-medium text-label">{grade.given || '— (leer)'}</span>
        </div>
        <div>
          <span className="block text-xs text-label-2">Musterlösung</span>
          <span className="font-medium text-label">{grade.expected}</span>
        </div>
      </div>

      {grade.feedback && <p className="text-xs leading-relaxed text-label-2">{grade.feedback}</p>}

      {canSelfGrade && (
        <div className="flex flex-wrap items-center gap-2 border-t border-separator pt-2.5">
          <span className="text-xs font-medium text-label-2">Deine Bewertung:</span>
          {Array.from({ length: grade.max + 1 }, (_, pts) => (
            <Button
              key={pts}
              size="sm"
              variant={grade.points === pts ? 'primary' : 'secondary'}
              onClick={() => onSelfGrade(pts)}
            >
              {pts} {pts === 1 ? 'Punkt' : 'Punkte'}
            </Button>
          ))}
        </div>
      )}
    </Card>
  )
}

function describeTaskPrompt(task: ExamTask): string {
  switch (task.kind) {
    case 'free-ko':
      return task.q
    case 'copula':
      return `${task.stem} ___`
    case 'particle':
      return `${task.before}${task.noun}[___]${task.after}`
    case 'translate':
      return `${task.dir === 'ko-de' ? 'KO→DE' : 'DE→KO'}: ${task.prompt}`
    case 'conjugation':
      return `${task.lemma} (${task.de}) – ${CONJUGATION_FORM_LABELS[task.form]}`
    case 'negation':
      return `${task.lemma} (${task.de}) mit ${task.neg === 'an' ? '안' : '못'}`
    case 'gap':
      return `${task.before}___${task.after} (${task.de})`
    case 'pronunciation':
      return `Aussprache von „${task.word}“`
    case 'error':
      return `Fehlersuche: ${task.tokens.join(' ')}`
  }
}
