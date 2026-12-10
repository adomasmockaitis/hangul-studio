import { seenOnly } from '../../lib/seen'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Play, RotateCcw, Snail, Volume2, X } from 'lucide-react'
import { ExerciseShell, type ExerciseFeedback, type ExercisePhase } from '../../components/ExerciseShell'
import type { HangulCanvasHandle } from '../../components/HangulCanvas'
import { Badge, Button, Card, EmptyState, Group, PageHeader, SegmentedControl } from '../../components/ui'
import { A1_PART_1, A1_PART_2 } from '../../data/a1StarterPacks'
import { conjKey, isConjugable, weakConjKeys } from '../../lib/conjWeak'
import { activeOnly } from '../../lib/folders'
import {
  IRREGULAR_LEXICON,
  classifyLemma,
  conjugate,
  type ConjugateOptions,
  type ConjugationResult,
} from '../../lib/grammar/morphology'
import { createRng } from '../../lib/grammar/templateEngine'
import { sameSentence } from '../../lib/ink'
import { createPalmGuard } from '../../lib/palmGuard'
import { playSound } from '../../lib/sounds'
import { prepareRound, speak, speakSlow, stopSpeech } from '../../lib/speech'
import { useApp } from '../../store'
import type { ConjugationKey } from '../../types'
import {
  GrammarDockTools,
  GrammarInputArea,
  recognizeGrammarCanvas,
  type GrammarInputMode,
} from './GrammarInput'

export interface ConjugationTrainerProps {
  onExit: () => void
}

type ConjModeId =
  | 'present_inf'
  | 'present_form'
  | 'past_inf'
  | 'past_form'
  | 'hon_present'
  | 'hon_past'
  | 'neg_short'
  | 'neg_long'

type FocusFilter = 'all' | 'irregular' | 'p' | 'd' | 'eu' | 'l' | 'honorific' | 'weak'
type PromptLang = 'both' | 'ko' | 'de'

interface ConjModeSpec {
  id: ConjModeId
  label: string
  hint: string
  logKey: ConjugationKey
}

const CONJ_MODES: readonly ConjModeSpec[] = [
  { id: 'present_inf', label: 'Präsens informell', hint: '-아요 / -어요 / -해요', logKey: 'presentPolite' },
  { id: 'present_form', label: 'Präsens formell', hint: '-습니다 / -ㅂ니다', logKey: 'presentFormal' },
  { id: 'past_inf', label: 'Vergangenheit informell', hint: '-았어요 / -었어요 / -했어요', logKey: 'pastPolite' },
  { id: 'past_form', label: 'Vergangenheit formell', hint: '-았습니다 / -었습니다', logKey: 'pastPolite' },
  { id: 'hon_present', label: 'Honorativ Präsens', hint: '-(으)세요 · 드세요/계세요/주무세요', logKey: 'presentPolite' },
  { id: 'hon_past', label: 'Honorativ Vergangenheit', hint: '-(으)셨어요 · 드셨어요', logKey: 'pastPolite' },
  { id: 'neg_short', label: 'Verneinung kurz', hint: '안 / 못 (inkl. Nomen + 안 해요)', logKey: 'presentPolite' },
  { id: 'neg_long', label: 'Verneinung lang', hint: '-지 않아요 / -지 못해요', logKey: 'presentPolite' },
]

const FOCUS_OPTIONS: readonly { id: FocusFilter; label: string; subtitle: string }[] = [
  { id: 'all', label: 'Gemischt (alle Verben & Adjektive)', subtitle: 'Aus aktiven Ordnern & A1-Kernwortschatz' },
  { id: 'irregular', label: 'Alle Unregelmäßigen', subtitle: 'ㅂ, ㄷ, ㅡ, ㄹ, 르 & Honorativ-Sonderverben' },
  { id: 'p', label: 'ㅂ-Unregelmäßige (ㅂ → 우)', subtitle: '춥다, 덥다, 맵다, 쉽다, 어렵다, 고맙다' },
  { id: 'd', label: 'ㄷ-Unregelmäßige (ㄷ → ㄹ)', subtitle: '듣다, 걷다, 묻다' },
  { id: 'eu', label: 'ㅡ-Ausfall', subtitle: '쓰다, 크다, 바쁘다, 아프다, 예쁘다' },
  { id: 'l', label: 'ㄹ-Wegfall', subtitle: '살다, 만들다, 놀다' },
  { id: 'honorific', label: 'Honorativ-Fokus', subtitle: '드시다, 주무시다, 계시다, 사세요, 들으세요' },
  { id: 'weak', label: 'Noch unsicher', subtitle: 'Formen, die du zuletzt falsch hattest' },
]

const GROUP_BADGE: Readonly<Record<string, string>> = {
  regular: 'Regelmäßig',
  'p-u': 'ㅂ-unregelmäßig',
  'p-o': 'ㅂ-unregelmäßig (오)',
  'd-l': 'ㄷ-unregelmäßig',
  'eu-drop': 'ㅡ-Ausfall',
  'l-drop': 'ㄹ-Wegfall',
  reu: '르-unregelmäßig',
  reo: '러-unregelmäßig',
  'u-drop': 'ㅜ-Ausfall',
  hada: '하다-Verb',
  'honorific-stem': 'Honorativ-Stamm',
}

interface VerbEntry {
  recordId: string
  korean: string
  german: string
  isAdjective: boolean
}

interface ConjTask {
  verb: VerbEntry
  mode: ConjModeSpec
  modeLabel: string
  result: ConjugationResult
}

function buildConjOptions(modeId: ConjModeId, lemma: string, seedIdx: number): { opts: ConjugateOptions; label: string } {
  const isAdj = IRREGULAR_LEXICON.adjectives.has(lemma)
  switch (modeId) {
    case 'present_inf':
      return { opts: { tense: 'present', style: 'informal', honorific: false }, label: 'Präsens informell (-아요/-어요)' }
    case 'present_form':
      return { opts: { tense: 'present', style: 'formal', honorific: false }, label: 'Präsens formell (-습니다/-ㅂ니다)' }
    case 'past_inf':
      return { opts: { tense: 'past', style: 'informal', honorific: false }, label: 'Vergangenheit informell (-았/었어요)' }
    case 'past_form':
      return { opts: { tense: 'past', style: 'formal', honorific: false }, label: 'Vergangenheit formell (-았/었습니다)' }
    case 'hon_present':
      return { opts: { tense: 'present', style: 'informal', honorific: true }, label: 'Honorativ Präsens (-(으)세요)' }
    case 'hon_past':
      return { opts: { tense: 'past', style: 'informal', honorific: true }, label: 'Honorativ Vergangenheit (-(으)셨어요)' }
    case 'neg_short': {
      const useMot = !isAdj && seedIdx % 2 === 1
      return {
        opts: { tense: 'present', style: 'informal', honorific: false, negation: useMot ? 'mot' : 'an' },
        label: useMot ? 'Kurze Verneinung (못 – nicht können)' : 'Kurze Verneinung (안 – nicht)',
      }
    }
    case 'neg_long': {
      const useMot = !isAdj && seedIdx % 2 === 1
      return {
        opts: { tense: 'present', style: 'informal', honorific: false, negation: useMot ? 'ji-mot' : 'ji-anta' },
        label: useMot ? 'Lange Verneinung (-지 못하다)' : 'Lange Verneinung (-지 않다)',
      }
    }
  }
}

export function ConjugationTrainer({ onExit }: ConjugationTrainerProps) {
  const { words, folders, settings, updateSettings, conjLog, recordConj } = useApp()

  const [selectedModes, setSelectedModes] = useState<ConjModeId[]>([
    'present_inf',
    'past_inf',
    'hon_present',
    'neg_short',
  ])
  const [focus, setFocus] = useState<FocusFilter>('all')
  const [promptLang, setPromptLang] = useState<PromptLang>('both')
  const [count, setCount] = useState(10)
  const [session, setSession] = useState<ConjTask[] | null>(null)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<ExercisePhase>('input')
  const [inputMode, setInputMode] = useState<GrammarInputMode>('write')
  const [textValue, setTextValue] = useState('')
  const [strokeCount, setStrokeCount] = useState(0)
  const [erasing, setErasing] = useState(false)
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [manualPending, setManualPending] = useState(false)
  const [results, setResults] = useState<{ ok: boolean }[]>([])

  const canvasRef = useRef<HangulCanvasHandle | null>(null)
  const palmGuard = useMemo(() => createPalmGuard(), [])

  const activeUserVerbs = useMemo(
    () => seenOnly(activeOnly(words, folders)).filter(isConjugable),
    [words, folders],
  )

  const weakSet = useMemo(
    () => weakConjKeys(conjLog, activeUserVerbs),
    [conjLog, activeUserVerbs],
  )

  const baseVerbPool = useMemo<VerbEntry[]>(() => {
    const map = new Map<string, VerbEntry>()
    for (const w of activeUserVerbs) {
      const ko = w.korean.trim()
      if (!ko.endsWith('다') || ko === '이다' || ko === '아니다') continue
      map.set(ko, {
        recordId: w.id,
        korean: ko,
        german: w.german,
        isAdjective: w.wordType === 'adjective' || IRREGULAR_LEXICON.adjectives.has(ko),
      })
    }
    for (const s of [...A1_PART_1.words, ...A1_PART_2.words]) {
      if (s.wordType !== 'verb' && s.wordType !== 'adjective') continue
      if (s.korean === '이다' || s.korean === '아니다' || map.has(s.korean)) continue
      map.set(s.korean, {
        recordId: s.korean,
        korean: s.korean,
        german: s.german,
        isAdjective: s.wordType === 'adjective' || IRREGULAR_LEXICON.adjectives.has(s.korean),
      })
    }
    return [...map.values()]
  }, [activeUserVerbs])

  const filteredPool = useMemo(() => {
    return baseVerbPool.filter((v) => {
      try {
        const g = classifyLemma(v.korean)
        switch (focus) {
          case 'all':
            return true
          case 'irregular':
            return g !== 'regular' && g !== 'hada'
          case 'p':
            return g === 'p-u' || g === 'p-o'
          case 'd':
            return g === 'd-l'
          case 'eu':
            return g === 'eu-drop'
          case 'l':
            return g === 'l-drop'
          case 'honorific':
            return g === 'honorific-stem' || v.korean in IRREGULAR_LEXICON.honorificSuppletives || g === 'l-drop' || g === 'd-l'
          case 'weak':
            return CONJ_MODES.some((m) => weakSet.has(conjKey(v.recordId, m.logKey)))
        }
      } catch {
        return false
      }
    })
  }, [baseVerbPool, focus, weakSet])

  const toggleMode = (id: ConjModeId) => {
    setSelectedModes((prev) =>
      prev.includes(id)
        ? prev.length > 1 ? prev.filter((x) => x !== id) : prev
        : [...prev, id],
    )
  }

  const startSession = () => {
    const pool = filteredPool.length ? filteredPool : baseVerbPool
    const rng = createRng(Date.now())
    const modesToUse = CONJ_MODES.filter((m) => selectedModes.includes(m.id))
    const built: ConjTask[] = []

    const shuffledVerbs = [...pool]
    for (let i = shuffledVerbs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[shuffledVerbs[i], shuffledVerbs[j]] = [shuffledVerbs[j], shuffledVerbs[i]]
    }

    for (let i = 0; i < count && shuffledVerbs.length > 0; i++) {
      const verb = shuffledVerbs[i % shuffledVerbs.length]
      const mode =
        focus === 'honorific'
          ? (modesToUse.find((m) => m.id === 'hon_present' || m.id === 'hon_past') ??
              CONJ_MODES.find((m) => m.id === 'hon_present')!)
          : modesToUse[(i + Math.floor(rng() * modesToUse.length)) % modesToUse.length]
      try {
        const { opts, label } = buildConjOptions(mode.id, verb.korean, i)
        const res = conjugate(verb.korean, opts)
        built.push({ verb, mode, modeLabel: label, result: res })
      } catch {
        /* ungültiges Nutzer-Lemma überspringen */
      }
    }

    setSession(built)
    setIndex(0)
    setResults([])
    setTextValue('')
    setStrokeCount(0)
    setErasing(false)
    setFeedback(null)
    setManualPending(false)
    setPhase('input')
  }

  useEffect(() => {
    if (!session) return
    const upcoming = session.slice(index, index + 4).map((t) => t.result.form)
    if (upcoming.length) void prepareRound(upcoming, [], 1500)
    return () => {
      stopSpeech()
    }
  }, [session, index])

  const resetInputs = () => {
    setTextValue('')
    setStrokeCount(0)
    setErasing(false)
    setFeedback(null)
    setManualPending(false)
    canvasRef.current?.clear()
    setPhase('input')
  }

  const current = session?.[index]
  const finished = session !== null && index >= session.length

  const finishTask = (task: ConjTask, ok: boolean) => {
    setResults((prev) => [...prev, { ok }])
    recordConj(task.verb.recordId, task.mode.logKey, ok)
    playSound(ok ? 'success' : 'error')
    if (ok && settings.autoSpeak) speak(task.result.form)

    setFeedback({
      tone: ok ? 'success' : 'danger',
      title: ok ? `Richtig! ${task.result.form}` : `Lösung: ${task.result.form}`,
      summary: task.result.explanation,
      details: (
        <div className="space-y-2">
          <p lang="ko" className="text-lg font-bold text-label">
            {task.verb.korean} → {task.result.form}
          </p>
          <p className="text-xs text-label-2">{task.verb.german}</p>
          <p className="text-xs text-label">{task.result.explanation}</p>
        </div>
      ),
      detailsLabel: 'Bildungsregel',
    })
  }

  const handleCheck = async () => {
    if (!current || phase !== 'input') return
    let userAnswer = textValue.trim()

    if (inputMode === 'write') {
      setPhase('checking')
      const rec = await recognizeGrammarCanvas(canvasRef.current, current.result.form, settings)
      if (rec.via === 'manual' || !rec.text) {
        setManualPending(true)
        setPhase('feedback')
        setFeedback({
          tone: 'warning',
          title: 'Selbst-Check (Handschrift-Erkennung offline)',
          summary: `Erwartet: ${current.result.form} (${current.result.explanation})`,
        })
        return
      }
      userAnswer = rec.text
    }

    const ok = sameSentence(userAnswer, current.result.form)
    finishTask(current, ok)
    setPhase('feedback')
  }

  const handleManualGrade = (ok: boolean) => {
    if (!current || !manualPending) return
    setManualPending(false)
    finishTask(current, ok)
  }

  const handleNext = () => {
    if (manualPending) return
    setIndex((i) => i + 1)
    resetInputs()
  }

  const handleSkip = () => {
    if (!current) return
    finishTask(current, false)
    setIndex((i) => i + 1)
    resetInputs()
  }

  // ---------- Trainings-Abschluss ----------
  if (finished && session) {
    const right = results.filter((r) => r.ok).length
    const total = results.length || session.length
    const pct = total ? Math.round((right / total) * 100) : 0
    return (
      <div className="mx-auto w-full max-w-2xl p-4">
        <PageHeader title="Beugungs-Trainer" subtitle="Auswertung" />
        <Card>
          <EmptyState
            badge={<Badge tone={pct >= 75 ? 'success' : 'warning'}>{pct} % richtig</Badge>}
            title={`${right} von ${total} Formen richtig gebeugt`}
            description="Falsch gelöste Formen werden im Beugungs-Protokoll gespeichert und unter „Noch unsicher“ gesammelt."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={startSession}>
                  <RotateCcw size={16} /> Neue Runde
                </Button>
                <Button variant="secondary" onClick={() => setSession(null)}>
                  Konfiguration
                </Button>
                <Button variant="plain" onClick={onExit}>
                  Zum Labor
                </Button>
              </div>
            }
          />
        </Card>
      </div>
    )
  }

  // ---------- Aktive Übung ----------
  if (session && current) {
    const groupLabel = GROUP_BADGE[current.result.group] ?? 'Spezial'
    const checkDisabled = inputMode === 'write' ? strokeCount === 0 : !textValue.trim()

    return (
      <ExerciseShell
        progress={index / session.length}
        progressLabel={`${index + 1} / ${session.length}`}
        onClose={() => setSession(null)}
        handedness={settings.handedness}
        palmGuard={palmGuard}
        phase={phase}
        onCheck={() => void handleCheck()}
        onNext={handleNext}
        onSkip={phase === 'input' ? handleSkip : undefined}
        onRetry={phase === 'feedback' && !manualPending ? () => resetInputs() : undefined}
        checkDisabled={checkDisabled}
        nextDisabled={manualPending}
        prompt={current.modeLabel}
        target={
          promptLang === 'ko'
            ? current.verb.korean
            : promptLang === 'de'
              ? current.verb.german
              : `${current.verb.korean} · ${current.verb.german}`
        }
        audio={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speak(phase === 'feedback' ? current.result.form : current.verb.korean)}
              aria-label="Anhören"
              title="Anhören"
              className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft"
            >
              <Volume2 size={18} />
            </button>
            <button
              type="button"
              onClick={() => speakSlow(phase === 'feedback' ? current.result.form : current.verb.korean)}
              aria-label="Langsam anhören"
              title="Langsam (75 %)"
              className="grid h-11 w-11 place-items-center rounded-full border border-separator bg-surface-2 text-label transition hover:bg-accent-soft"
            >
              <Snail size={18} />
            </button>
          </div>
        }
        feedback={feedback}
        dockTools={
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
          />
        }
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2.5">
          <Card className="shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="accent">{current.modeLabel}</Badge>
              <Badge tone="neutral">{groupLabel}</Badge>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {promptLang !== 'de' && (
                <span lang="ko" className="text-2xl font-bold text-label">{current.verb.korean}</span>
              )}
              {promptLang !== 'ko' && (
                <span className="text-base text-label-2">{current.verb.german}</span>
              )}
            </div>
          </Card>

          {manualPending && (
            <Card className="shrink-0 border-warning/40 bg-warning/10">
              <p className="text-sm font-semibold text-label">
                Lösung: <span lang="ko" className="text-accent">{current.result.form}</span>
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

          <GrammarInputArea
            mode={inputMode}
            textValue={textValue}
            onTextChange={setTextValue}
            onSubmit={() => void handleCheck()}
            placeholder="Gebeugte Form eingeben…"
            canvasRef={canvasRef}
            syllableCount={Math.max(3, Array.from(current.result.form.replace(/\s+/g, '')).length)}
            erasing={erasing}
            onErasingChange={setErasing}
            onStrokeCountChange={setStrokeCount}
            palmGuard={palmGuard}
            settings={settings}
            onPenOnlyChange={(penOnlyMode) => updateSettings({ penOnlyMode })}
            onLayoutChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
            disabled={phase !== 'input'}
          />
        </div>
      </ExerciseShell>
    )
  }

  // ---------- Konfigurations-Ansicht ----------
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-4">
      <PageHeader
        title="Beugungs-Trainer"
        subtitle="Präsens, Formell, Honorativ, Vergangenheit, Verneinung & Unregelmäßige (Plan 5.4)"
        right={
          <Button variant="secondary" size="sm" onClick={onExit}>
            <ArrowLeft size={16} /> Zurück
          </Button>
        }
      />

      <Group title="Fokus & Unregelmäßige">
        <div className="grid gap-2 sm:grid-cols-2">
          {FOCUS_OPTIONS.map((opt) => {
            const active = focus === opt.id
            const disabled = opt.id === 'weak' && weakSet.size === 0
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => setFocus(opt.id)}
                className={`min-h-12 rounded-2xl border p-3 text-left transition active:scale-[0.98] disabled:opacity-45 ${
                  active ? 'border-accent bg-accent-soft' : 'border-separator bg-surface-2 hover:bg-fill-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-semibold ${active ? 'text-accent' : 'text-label'}`}>
                    {opt.label}
                  </span>
                  {opt.id === 'weak' && (
                    <Badge tone={weakSet.size ? 'warning' : 'neutral'}>{weakSet.size}</Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-label-2">{opt.subtitle}</p>
              </button>
            )
          })}
        </div>
      </Group>

      <Group title="Welche Formen üben?">
        <div className="grid gap-2 sm:grid-cols-2">
          {CONJ_MODES.map((m) => {
            const checked = selectedModes.includes(m.id)
            return (
              <label
                key={m.id}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${
                  checked ? 'border-accent bg-accent-soft/50' : 'border-separator bg-surface-2'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMode(m.id)}
                  className="h-4 w-4 accent-accent"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-label">{m.label}</span>
                  <span className="block text-xs text-label-2">{m.hint}</span>
                </span>
              </label>
            )
          })}
        </div>
      </Group>

      <Group title="Anzeige & Umfang">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-label-2">Grundwort in der Aufgabe</p>
            <SegmentedControl<PromptLang>
              value={promptLang}
              onChange={setPromptLang}
              fullWidth
              options={[
                { value: 'both', label: 'Beides' },
                { value: 'ko', label: 'Koreanisch' },
                { value: 'de', label: 'Deutsch' },
              ]}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-label-2">Anzahl Aufgaben</p>
            <div className="flex gap-2">
              {[5, 10, 15, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`min-h-11 flex-1 rounded-full border text-sm font-semibold transition ${
                    count === n
                      ? 'border-accent bg-accent text-white'
                      : 'border-separator bg-surface-2 text-label hover:bg-fill-4'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Group>

      <Button variant="primary" size="lg" fullWidth onClick={startSession}>
        <Play size={18} /> Training starten ({filteredPool.length || baseVerbPool.length} Verben)
      </Button>
    </div>
  )
}
