/**
 * Partikel-Trainer: Übersicht der 10 Partikeln (Kapitel), Lernpfad je Partikel
 * (Check → Erklärung → Aufwärmen → Mini-Test) und Trainingsrunden mit Auto-Stufe.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Circle, KeyRound, Lightbulb, Loader2, Play,
  PenLine, RotateCcw, Shuffle, Snail, Sparkles, Swords, Volume2, X,
} from 'lucide-react'
import { HangulCanvas } from '../components/HangulCanvas'
import { Group, Segmented, SessionBar, Sheet, StartButton, SubOption, Toggle } from '../components/ui'
import { SentenceWriter, type SentenceResult } from '../components/SentenceWriter'
import { sameSentence } from '../lib/ink'
import { useToast } from '../components/Toasts'
import { newStats } from '../data/demo'
import { computeLevel } from '../lib/level'
import { navigate } from '../lib/route'
import { playSound } from '../lib/sounds'
import { prepareRound, prepareSentences, speak, speakGerman, speakSlow } from '../lib/speech'
import { generateSentences, gradeTranslations, pickVocab, type TranslationGrade } from '../lib/particles/ai'
import { DUELS, type ParticleDuel } from '../lib/particles/duels'
import { covers, makeRoundVocab, newWordBudget, vocabSize, type NewWord } from '../lib/particles/vocab'
import { GLOSSARY } from '../lib/particles/glossary'
import { CHAPTERS, LEVEL_NAMES, chapterOf, type Level, type ParticleChapter } from '../lib/particles/content'
import {
  MAX_AI, PASS_MARK, accuracy, buildCheck, buildDuelRound, buildMiniTest, buildRound, buildWarmup, chapterProgress, effectiveLevel, isLearned,
  levelFromLearnLevel, recordResults, setStatus, type ChapterStatus, type InputMode, type Task, type TaskResult,
} from '../lib/particles/engine'
import {
  NULL_BUTTON_LABEL, NULL_PARTICLE, PARTICLE_IDS, checkGap, familyOf, fillSentence, formTip, isAcceptedAlt, normalizeGapAnswer, parseSentence,
  type Gap, type ParticleId,
} from '../lib/particles/forms'
import type { PoolSentence } from '../lib/particles/pool'
import { useApp } from '../store'
import { activeOnly } from '../lib/folders'
import type { WordItem } from '../types'
import { SlowButton } from '../components/SlowButton'

const STATUS_LABEL: Record<ChapterStatus, string> = { new: 'Neu', known: 'Bekannt', learning: 'In Arbeit', passed: 'Gelernt' }

// ---------- Lokale Einstellungen (nur localStorage, kein Sync-Schema) ----------

const LS_INPUT_MODE = 'hs.particles.inputMode'
const LS_TRANSLATIONS = 'hs.particles.translations'
const PREFS_EVENT = 'hs:particles-prefs'

function readInputMode(): InputMode {
  try {
    const v = localStorage.getItem(LS_INPUT_MODE)
    if (v === 'choice' || v === 'keyboard' || v === 'write' || v === 'mix') return v
  } catch {
    /* ignore */
  }
  return 'mix'
}

function readStoredTranslations(): boolean | null {
  try {
    const v = localStorage.getItem(LS_TRANSLATIONS)
    if (v === '1' || v === 'true') return true
    if (v === '0' || v === 'false') return false
  } catch {
    /* ignore */
  }
  return null
}

function useParticlePrefs(hasGeminiKey: boolean) {
  const [inputMode, setInputModeState] = useState<InputMode>(readInputMode)
  const [storedTrans, setStoredTrans] = useState<boolean | null>(readStoredTranslations)

  useEffect(() => {
    const sync = () => {
      setInputModeState(readInputMode())
      setStoredTrans(readStoredTranslations())
    }
    window.addEventListener(PREFS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PREFS_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const setInputMode = (m: InputMode) => {
    try {
      localStorage.setItem(LS_INPUT_MODE, m)
    } catch {
      /* ignore */
    }
    setInputModeState(m)
    window.dispatchEvent(new Event(PREFS_EVENT))
  }

  const setTranslationsOn = (on: boolean) => {
    try {
      localStorage.setItem(LS_TRANSLATIONS, on ? '1' : '0')
    } catch {
      /* ignore */
    }
    setStoredTrans(on)
    window.dispatchEvent(new Event(PREFS_EVENT))
  }

  // Standard: Aus, wenn kein Gemini-Key gesetzt, sonst An
  const translationsOn = storedTrans ?? hasGeminiKey
  return { inputMode, setInputMode, translationsOn, setTranslationsOn }
}

/** Formatiert `Code`-Abschnitte in Erklärungen und altNote lesbar als Inline-Pills */
function renderInlineCode(text: string): ReactNode {
  const parts = text.split(/`([^`]+)`/g)
  if (parts.length === 1) return text
  return parts.map((seg, idx) =>
    idx % 2 === 1 ? (
      <code key={idx} lang="ko" className="rounded bg-fill-3 px-1.5 py-0.5 font-sans font-semibold text-label">
        {seg}
      </code>
    ) : (
      <span key={idx}>{seg}</span>
    ),
  )
}

export function ParticleTrainer({ chapter }: { chapter: string }) {
  const id = (PARTICLE_IDS as string[]).includes(chapter) ? (chapter as ParticleId) : null
  useInitialAutoLevel()
  return id ? <ChapterView key={id} p={id} /> : <Hub />
}

/** Beim ersten Öffnen: Auto-Stufe aus dem allgemeinen Lernstand ableiten */
function useInitialAutoLevel() {
  const { particles, updateParticles, words, reviewLog } = useApp()
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    if (particles.metaUpdatedAt || particles.recent.length) return
    const l = levelFromLearnLevel(computeLevel(words, reviewLog).level)
    updateParticles((s) => ({ ...s, autoLevel: l, metaUpdatedAt: Date.now() }))
    // nur einmal beim ersten Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

// ---------- Übersicht ----------

function Hub() {
  const { particles } = useApp()
  const [sel, setSel] = useState<ParticleId[]>([])
  const [session, setSession] = useState<ParticleId[] | null>(null)
  const [activeDuel, setActiveDuel] = useState<ParticleDuel | null>(null)
  const learned = PARTICLE_IDS.filter((p) => isLearned(chapterProgress(particles, p).status))

  if (activeDuel) return <TrainSession particles={activeDuel.particles} duel={activeDuel} onExit={() => setActiveDuel(null)} />
  if (session) return <TrainSession particles={session} onExit={() => setSession(null)} />

  const toggle = (p: ParticleId) => setSel((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]))
  return (
    <div className="space-y-6">
      <Group
        bare
        title="Verwechslungs-Duelle (Klausur-Fokus)"
        footer="Je 10 gezielte Sätze zu den wichtigsten Klausur-Fallen – immer mit allen Lücken und unabhängig vom eigenen Wörterbuch."
      >
        <div className="grid gap-2 sm:grid-cols-2">
          {DUELS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveDuel(d)}
              className="card flex items-center gap-3 p-3 text-left transition-colors hover:bg-fill-4"
            >
              <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl px-1 text-white" style={{ background: d.color }}>
                <Swords size={15} className="opacity-90" />
                <span lang="ko" className="mt-0.5 truncate text-[10px] font-bold leading-none">{d.badge.split(' · ')[0]}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span lang="ko" className="block truncate font-semibold">{d.title}</span>
                <span className="block truncate text-xs text-label-2">{d.subtitle}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-label-3" />
            </button>
          ))}
        </div>
      </Group>

      <Group
        bare
        title="Welche Partikeln?"
        footer="Kapitel antippen zum Lernen und Üben. Für gemischtes Üben mehrere über den Kreis rechts auswählen – schwache Partikeln und Verwechslungen kommen öfter."
      >

        <div className="stagger space-y-2">
          {CHAPTERS.map((c) => {
            const cp = chapterProgress(particles, c.id)
            const acc = accuracy(cp)
            const on = sel.includes(c.id)
            return (
              <div key={c.id} className="card flex items-stretch overflow-hidden">
                <button
                  className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left transition-colors hover:bg-fill-4"
                  onClick={() => navigate(`/ueben/partikel/${c.id}`)}
                >
                  <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl text-white" style={{ background: c.color }}>
                    <span className="text-[10px] font-semibold opacity-80">{c.order}</span>
                    <span lang="ko" className="-mt-0.5 text-sm font-bold leading-none">{c.forms.split(/[ /·]+/)[0]}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span lang="ko" className="font-semibold">{c.forms}</span>
                      <span className="text-sm text-label-2">{c.name}</span>
                    </span>
                    <span className="block truncate text-xs text-label-3">{c.short}</span>
                    {acc !== null && (
                      <span className="mt-1.5 block h-1 w-full max-w-40 overflow-hidden rounded-full bg-fill-2" title={`${Math.round(acc * 100)} % richtig`}>
                        <span className="block h-full rounded-full bg-green" style={{ width: `${Math.round(acc * 100)}%` }} />
                      </span>
                    )}
                  </span>
                  <StatusPill status={cp.status} />
                  <ChevronRight size={18} className="shrink-0 text-label-3" />
                </button>
                <button
                  className={`flex w-12 shrink-0 items-center justify-center border-l border-separator transition-colors ${on ? 'bg-blue/10 text-blue' : 'text-label-3 hover:bg-fill-4'}`}
                  onClick={() => toggle(c.id)}
                  aria-pressed={on}
                  aria-label={`${c.forms} für gemischtes Üben auswählen`}
                >
                  {on ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                </button>
              </div>
            )
          })}
        </div>
      </Group>

      <LevelCard title="Wie üben?" />

      <div className="space-y-2">
        <StartButton onClick={() => setSession(sel)} disabled={!sel.length}>
          {sel.length ? `Training starten (${sel.length} ${sel.length === 1 ? 'Partikel' : 'Partikeln'})` : 'Partikeln oben auswählen'}
        </StartButton>
        <div className="flex flex-wrap justify-center gap-2">
          <button className="btn-soft" disabled={!learned.length} onClick={() => setSession(learned)}>
            <Shuffle size={16} /> Alle gelernten mischen{learned.length ? ` (${learned.length})` : ''}
          </button>
          {sel.length > 0 && <button className="btn-soft" onClick={() => setSel([])}>Auswahl aufheben</button>}
        </div>
      </div>
    </div>
  )
}

function StatusPill({ status }: { status: ChapterStatus }) {
  const cls = status === 'passed' || status === 'known' ? 'bg-green/15 text-green' : status === 'learning' ? 'bg-orange/15 text-orange' : 'bg-fill-3 text-label-2'
  return <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-medium sm:inline ${cls}`}>{STATUS_LABEL[status]}</span>
}

function LevelCard({ title = 'Schwierigkeit' }: { title?: string }) {
  const { particles, updateParticles, settings } = useApp()
  const { inputMode, setInputMode, translationsOn, setTranslationsOn } = useParticlePrefs(Boolean(settings.geminiApiKey.trim()))
  const lvl = effectiveLevel(particles)
  const win = particles.recent.slice(-20)
  const rate = win.length ? Math.round((win.filter((r) => r.ok).length / win.length) * 100) : null
  return (
    <Group
      title={title}
      footer="1 Einsteiger · 2 Anfänger · 3 Mittel · 4 Fortgeschritten · 5 Profi. Auto steigt bei über 85 % richtig und sinkt unter 60 % (letzte 20 Aufgaben)."
      className="space-y-3"
    >
      <p className="text-[15px]">
        {particles.level === 'auto' ? <>Auto · zurzeit <b>Stufe {lvl}</b> ({LEVEL_NAMES[lvl - 1]})</> : <><b>Stufe {lvl}</b> ({LEVEL_NAMES[lvl - 1]})</>}
        {rate !== null && <span className="text-label-2"> · zuletzt {rate} % richtig</span>}
      </p>
      <div className="overflow-x-auto">
        <Segmented<string>
          label="Schwierigkeit"
          value={String(particles.level)}
          onChange={(v) => updateParticles((s) => ({ ...s, level: v === 'auto' ? 'auto' : (Number(v) as Level), metaUpdatedAt: Date.now() }))}
          options={[{ value: 'auto', label: 'Auto' }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))]}
        />
      </div>

      <SubOption label="Eingabeart">
        <div className="overflow-x-auto">
          <Segmented<InputMode>
            label="Eingabeart"
            value={inputMode}
            onChange={setInputMode}
            options={[
              { value: 'choice', label: 'Antippen' },
              { value: 'keyboard', label: 'Tastatur' },
              { value: 'write', label: 'Handschrift' },
              { value: 'mix', label: 'Mix' },
            ]}
          />
        </div>
      </SubOption>

      <div className="flex items-center justify-between gap-3 border-t border-separator pt-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Übersetzungen</p>
          <p className="text-xs text-label-2">Ganze Sätze in der 10er-Runde ins Koreanische übersetzen</p>
        </div>
        <Toggle checked={translationsOn} onChange={setTranslationsOn} label="Übersetzungen" />
      </div>
    </Group>
  )
}

// ---------- Kapitel ----------

type Stage = 'intro' | 'check' | 'checkDone' | 'explain' | 'warmup' | 'mini' | 'miniDone' | 'overview' | 'train'

function ChapterView({ p }: { p: ParticleId }) {
  const { particles, updateParticles } = useApp()
  const c = chapterOf(p)
  const cp = chapterProgress(particles, p)
  const [stage, setStage] = useState<Stage>(cp.status === 'new' ? 'intro' : 'overview')
  const [score, setScore] = useState(0)
  // Aufgaben je Durchgang einmal festlegen
  const [tasks, setTasks] = useState<Task[]>([])

  const start = (s: Stage) => {
    if (s === 'check') setTasks(buildCheck(particles, p))
    if (s === 'warmup') setTasks(buildWarmup(particles, p))
    if (s === 'mini') setTasks(buildMiniTest(particles, p))
    if (s === 'explain' && cp.status === 'new') updateParticles((st) => setStatus(st, p, 'learning'))
    setStage(s)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const finishGraded = (results: TaskResult[], next: 'checkDone' | 'miniDone') => {
    const ok = results.filter((r) => r.ok).length
    setScore(ok)
    updateParticles((st) => {
      let s = recordResults(st, results)
      if (ok >= PASS_MARK) s = setStatus(s, p, next === 'checkDone' ? (chapterProgress(s, p).status === 'passed' ? 'passed' : 'known') : 'passed')
      return s
    })
    playSound(ok >= PASS_MARK ? 'success' : 'error')
    setStage(next)
  }

  return (
    <div className="space-y-4">
      <button className="btn-soft !min-h-9 !py-1 text-sm" onClick={() => (stage === 'overview' || stage === 'intro' ? navigate('/ueben/partikel') : setStage(cp.status === 'new' ? 'intro' : 'overview'))}>
        <ArrowLeft size={16} /> {stage === 'overview' || stage === 'intro' ? 'Alle Partikeln' : `Zurück zu ${c.forms}`}
      </button>

      {stage !== 'train' && stage !== 'check' && stage !== 'warmup' && stage !== 'mini' && <ChapterHead c={c} status={cp.status} />}

      {stage === 'intro' && (
        <div className="card fade-up space-y-4 p-5 text-center">
          <p className="text-lg font-semibold">Kennst du <span lang="ko">{c.forms}</span> schon?</p>
          <p className="text-sm text-label-2">Mit einem kurzen Check aus 5 Aufgaben kannst du die Erklärung überspringen.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="btn-soft" onClick={() => start('check')}><Check size={16} /> Ja, kurz prüfen</button>
            <button className="btn-primary" onClick={() => start('explain')}><BookOpen size={16} /> Nein, erklär es mir</button>
          </div>
        </div>
      )}

      {stage === 'check' && <Session key="check" tasks={tasks} title={`Check · ${c.forms}`} onFinish={(r) => finishGraded(r, 'checkDone')} onCancel={() => setStage('intro')} />}

      {stage === 'checkDone' && (
        <ResultCard ok={score >= PASS_MARK} score={score} total={5}
          title={score >= PASS_MARK ? 'Bestanden – du kennst die Partikel!' : 'Noch nicht ganz sicher'}
          text={score >= PASS_MARK ? 'Du kannst direkt trainieren. Die Erklärung bleibt jederzeit abrufbar.' : 'Wir empfehlen die Erklärung mit Aufwärmen und Mini-Test. Du kannst aber auch gleich trainieren.'}
        >
          {score >= PASS_MARK ? (
            <>
              <button className="btn-primary" onClick={() => setStage('train')}><Play size={16} /> Training starten</button>
              <button className="btn-soft" onClick={() => start('explain')}><BookOpen size={16} /> Erklärung ansehen</button>
            </>
          ) : (
            <>
              <button className="btn-primary" onClick={() => start('explain')}><BookOpen size={16} /> Zur Erklärung</button>
              <button className="btn-soft" onClick={() => { updateParticles((st) => setStatus(st, p, 'learning')); setStage('train') }}>Trotzdem trainieren</button>
            </>
          )}
        </ResultCard>
      )}

      {stage === 'explain' && (
        <>
          <Explanation c={c} />
          <div className="flex flex-wrap justify-end gap-2">
            {cp.status !== 'new' && cp.status !== 'learning' && <button className="btn-soft" onClick={() => setStage('overview')}>Fertig</button>}
            <button className="btn-primary" onClick={() => start('warmup')}>Weiter zum Aufwärmen <ArrowRight size={16} /></button>
          </div>
        </>
      )}

      {stage === 'warmup' && (
        <Session key="warmup" tasks={tasks} title={`Aufwärmen · ${c.forms}`} subtitle="Mit Tipps – zählt nicht" onFinish={() => start('mini')} finishLabel="Zum Mini-Test" onCancel={() => setStage('explain')} />
      )}

      {stage === 'mini' && <Session key="mini" tasks={tasks} title={`Mini-Test · ${c.forms}`} onFinish={(r) => finishGraded(r, 'miniDone')} onCancel={() => setStage('explain')} />}

      {stage === 'miniDone' && (
        <ResultCard ok={score >= PASS_MARK} score={score} total={5}
          title={score >= PASS_MARK ? 'Mini-Test bestanden!' : 'Fast geschafft'}
          text={score >= PASS_MARK ? `${c.forms} ist freigeschaltet und kommt jetzt auch beim gemischten Üben dran.` : `Für das Bestehen brauchst du ${PASS_MARK} von 5. Schau dir die Erklärung noch einmal an oder versuch es gleich nochmal.`}
        >
          {score >= PASS_MARK ? (
            <button className="btn-primary" onClick={() => setStage('train')}><Play size={16} /> Training starten</button>
          ) : (
            <>
              <button className="btn-primary" onClick={() => start('mini')}><RotateCcw size={16} /> Mini-Test wiederholen</button>
              <button className="btn-soft" onClick={() => start('explain')}><BookOpen size={16} /> Erklärung</button>
            </>
          )}
          <button className="btn-soft" onClick={() => setStage('overview')}>Zur Übersicht</button>
        </ResultCard>
      )}

      {stage === 'overview' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => setStage('train')}><Play size={16} /> Training starten</button>
            <button className="btn-soft" onClick={() => start('explain')}><BookOpen size={16} /> Erklärung</button>
            <button className="btn-soft" onClick={() => start('mini')}><RotateCcw size={16} /> Mini-Test</button>
          </div>
          <div className="card divide-y divide-separator">
            {c.lessons.map((l) => {
              const acc = accuracy(cp, l.id, 1)
              const n = (cp.lessons[l.id]?.right ?? 0) + (cp.lessons[l.id]?.wrong ?? 0)
              return (
                <div key={l.id} className="flex items-center gap-3 p-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{l.title}</p>
                    <p className="text-sm text-label-2">{l.rule}</p>
                  </div>
                  <span className="shrink-0 text-right text-sm tabular-nums text-label-2">
                    {acc === null ? '–' : `${Math.round(acc * 100)} %`}
                    <span className="block text-xs text-label-3">{n} Aufgaben</span>
                  </span>
                </div>
              )
            })}
          </div>
          <LevelCard />
        </div>
      )}

      {stage === 'train' && <TrainSession particles={[p]} onExit={() => setStage('overview')} />}
    </div>
  )
}

function ChapterHead({ c, status }: { c: ParticleChapter; status: ChapterStatus }) {
  return (
    <div className="flex items-center gap-4">
      <span className="flex size-16 shrink-0 items-center justify-center rounded-3xl text-white shadow-sm" style={{ background: c.color }}>
        <span lang="ko" className="text-xl font-bold">{c.forms.split(/[ /·]+/)[0]}</span>
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-label-3">Kapitel {c.order} · {STATUS_LABEL[status]}</p>
        <h2 className="text-2xl font-bold tracking-tight"><span lang="ko">{c.forms}</span></h2>
        <p className="text-sm text-label-2">{c.name} – {c.short}</p>
      </div>
    </div>
  )
}

function ResultCard({ ok, score, total, title, text, children }: { ok: boolean; score: number; total: number; title: string; text: string; children: ReactNode }) {
  return (
    <div className="card fade-up space-y-3 p-6 text-center">
      <div className={`pop-in mx-auto flex size-14 items-center justify-center rounded-full ${ok ? 'bg-green/15 text-green' : 'bg-orange/15 text-orange'}`}>
        {ok ? <Check size={28} /> : <RotateCcw size={26} />}
      </div>
      <p className="text-3xl font-bold tabular-nums">{score} / {total}</p>
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-sm text-label-2">{text}</p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">{children}</div>
    </div>
  )
}

function Explanation({ c }: { c: ParticleChapter }) {
  return (
    <div className="fade-up space-y-4">
      <div className="card space-y-3 p-5">
        <p className="label">Regel</p>
        <p className="leading-relaxed">{c.rule}</p>
        {c.formRule && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl bg-fill-4 p-3 text-sm"><p className="font-semibold">Nach Konsonant (받침)</p><p lang="ko" className="text-label-2">{c.formRule.consonant}</p></div>
            <div className="rounded-2xl bg-fill-4 p-3 text-sm"><p className="font-semibold">Nach Vokal</p><p lang="ko" className="text-label-2">{c.formRule.vowel}</p></div>
          </div>
        )}
        <div className="flex gap-2 rounded-2xl bg-yellow/15 p-3 text-sm">
          <Lightbulb size={18} className="mt-0.5 shrink-0 text-orange" />
          <p><b>Merkhilfe:</b> {c.memory}</p>
        </div>
      </div>

      {c.lessons.length > 1 && (
        <div className="card space-y-2 p-5">
          <p className="label">Verwendungen</p>
          {c.lessons.map((l, i) => (
            <p key={l.id} className="text-sm"><b>{i + 1}. {l.title}:</b> <span className="text-label-2">{l.rule}</span></p>
          ))}
        </div>
      )}

      <div className="card divide-y divide-separator">
        <p className="label px-5 pt-4 pb-2">Beispiele</p>
        {c.examples.map((e) => (
          <button key={e.ko} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-fill-4" onClick={() => speak(e.ko)}>
            <span className="min-w-0 flex-1">
              <span lang="ko" className="block text-lg font-semibold">{e.ko}</span>
              <span className="block text-sm text-label-2">{e.de}</span>
            </span>
            <Volume2 size={18} className="shrink-0 text-label-3" />
          </button>
        ))}
      </div>

      <div className="card space-y-2 p-5">
        <p className="label">Typische Stolperfallen</p>
        <ul className="space-y-1.5 text-sm">
          {c.pitfalls.map((x) => <li key={x} className="flex gap-2"><X size={16} className="mt-0.5 shrink-0 text-red" /><span>{x}</span></li>)}
        </ul>
      </div>
    </div>
  )
}

// ---------- Übungsrunde ----------

interface Answered {
  task: Task
  ok: boolean
  /** Antwort je abgefragter Lücke */
  given: string[]
}

interface TranslationAnswer {
  task: Task
  answer: string
  /** Ohne Key: eigene Einschätzung nach dem Vergleich mit dem Mustersatz */
  selfOk?: boolean
}

/** Eine Folge von Aufgaben. Übersetzungen werden nur gesammelt (Bewertung macht der Aufrufer). */
function Session({
  tasks, title, subtitle, onFinish, onCancel, finishLabel, selfCheck = false, suppressWordPopup = false,
}: {
  /** Übersetzungen ohne Key: Selbstkontrolle mit Mustersatz */
  selfCheck?: boolean
  /** Neue Wörter nur im Satz antippbar machen, ohne vorheriges Pop-up (Duelle / A1-Auffüllung) */
  suppressWordPopup?: boolean
  tasks: Task[]
  title: string
  subtitle?: string
  onFinish: (results: TaskResult[], answered: Answered[], translations: TranslationAnswer[]) => void
  onCancel?: () => void
  finishLabel?: string
}) {
  const [i, setI] = useState(0)
  const [done, setDone] = useState<Answered[]>([])
  const [translations, setTranslations] = useState<TranslationAnswer[]>([])
  const finished = useRef(false)
  /** Neue Wörter, die in dieser Sitzung schon vorgestellt wurden */
  const [introduced, setIntroduced] = useState<Set<string>>(() => new Set())
  // Aktuelle und die nächsten 3 Sätze schon mit der Gemini-Stimme vorbereiten (spielen dann ohne Wartezeit natürlich)
  useEffect(() => {
    prepareSentences(tasks.slice(i, i + 4).map((t) => fillSentence(t.sentence.ko)))
  }, [tasks, i])

  const next = (a: Answered | null, t?: TranslationAnswer) => {
    const nd = a ? [...done, a] : done
    const nt = t ? [...translations, t] : translations
    setDone(nd)
    setTranslations(nt)
    if (i + 1 >= tasks.length) {
      if (finished.current) return
      finished.current = true
      onFinish(nd.map((x) => ({ sentence: x.task.sentence, ok: x.ok, level: x.task.level })), nd, nt)
    } else setI(i + 1)
  }

  if (!tasks.length) {
    return <div className="card p-6 text-center text-label-2">Für diese Auswahl gibt es gerade keine passenden Sätze.</div>
  }
  const task = tasks[i]
  // Neues Wort zum ersten Mal in diesem Satz: vorher als Pop-up vorstellen (außer bei Duellen / A1-Auffüllung)
  const showPopup = !suppressWordPopup && !task.filledUp
  const pending = showPopup ? (task.newWords ?? []).filter((w) => !introduced.has(w.ko)) : []
  return (
    <div className="space-y-4">
      {pending[0] && (
        <NewWordSheet key={pending[0].ko} word={pending[0]} more={pending.length - 1} onDone={() => setIntroduced((s) => new Set(s).add(pending[0].ko))} />
      )}
      <SessionBar title={title} current={i} total={tasks.length} extra={subtitle} onCancel={onCancel} />
      {pending.length ? (
        <div className="card p-8 text-center text-sm text-label-3">Neues Wort …</div>
      ) : task.kind === 'translate' ? (
        <TranslateTask key={task.key} task={task} selfCheck={selfCheck} onDone={(answer, selfOk) => next(null, { task, answer, selfOk })} last={i + 1 >= tasks.length} finishLabel={finishLabel} />
      ) : (
        <GapTask key={task.key} task={task} onDone={(a) => next(a)} last={i + 1 >= tasks.length} finishLabel={finishLabel} />
      )}
    </div>
  )
}

/** Pop-up „Neues Wort“: Bedeutung, Aussprache (normal/langsam), auf Wunsch einmal schreiben */
function NewWordSheet({ word, more, onDone }: { word: NewWord; more: number; onDone: () => void }) {
  const [write, setWrite] = useState(false)
  useEffect(() => {
    speak(word.ko)
  }, [word.ko])
  return (
    <Sheet open onClose={onDone} title="Neues Wort">
      <div className="space-y-4 text-center">
        <div className="pop-in">
          <p lang="ko" className="text-5xl font-bold">{word.ko}</p>
          <p className="mt-2 text-xl text-label-2">{word.de}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button className="btn-soft" onClick={() => speak(word.ko)}><Volume2 size={16} /> Anhören</button>
          <button className="btn-soft" onClick={() => speakSlow(word.ko)}><Snail size={16} /> Langsam</button>
          {!write && <button className="btn-soft" onClick={() => setWrite(true)}><PenLine size={16} /> Einmal schreiben</button>}
        </div>
        {write && (
          <div className="text-left">
            <HangulCanvas target={word.ko} onResult={() => undefined} />
          </div>
        )}
        <p className="text-xs text-label-3">Kommt im nächsten Satz vor{more > 0 ? ` – zusammen mit ${more} weiteren neuen ${more === 1 ? 'Wort' : 'Wörtern'}` : ''}. Im Satz ist es unterstrichen.</p>
        <button className="btn-primary w-full !py-3" onClick={onDone} autoFocus>Verstanden <ArrowRight size={16} /></button>
      </div>
    </Sheet>
  )
}

const LETTERS = ['1', '2', '3', '4']

function GapTask({ task, onDone, last, finishLabel }: { task: Task; onDone: (a: Answered) => void; last: boolean; finishLabel?: string }) {
  const parsed = useMemo(() => parseSentence(task.sentence.ko, task.sentence), [task.sentence])
  const [step, setStep] = useState(0) // Index in task.ask
  const [given, setGiven] = useState<string[]>([])
  const [okList, setOkList] = useState<boolean[]>([])
  const [showTip, setShowTip] = useState(task.showTip)
  /** Deutsche Übersetzung erst nach Klick auf den Tipp-Button (auch wenn Tipps automatisch offen sind). */
  const [showDe, setShowDe] = useState(false)
  const [typed, setTyped] = useState('')
  const [writeDone, setWriteDone] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  /** Ergebnis der Handschrift zwischen onResult und „Weiter“ */
  const writeOk = useRef(false)
  /** Was beim Schreiben gelesen wurde (ganzes Wort mit Partikel) – wird bei einem Fehler angezeigt */
  const writeRead = useRef('')
  /** Falls beim Schreiben eine akzeptierte Alternative erkannt wurde */
  const writeAlt = useRef<string | null>(null)
  const complete = given.length === task.ask.length
  const gapIndex = task.ask[Math.min(step, task.ask.length - 1)]
  const gap = parsed.gaps[gapIndex]
  const allOk = complete && okList.every(Boolean)

  useEffect(() => {
    if (!complete && task.kind === 'keyboard') inputRef.current?.focus()
  }, [step, complete, task.kind])

  const answer = (value: string, ok?: boolean) => {
    if (complete) return
    const normalized = normalizeGapAnswer(value)
    const correct = ok ?? checkGap(normalized, gap)
    const stored = normalized === NULL_PARTICLE ? NULL_PARTICLE : value.trim() || NULL_PARTICLE
    const g = [...given, stored]
    const o = [...okList, correct]
    setGiven(g)
    setOkList(o)
    setTyped('')
    writeAlt.current = null
    if (task.kind !== 'write') playSound(correct ? 'success' : 'error')
    if (g.length < task.ask.length) {
      setStep((s) => s + 1)
      setWriteDone(false)
    } else {
      speak(fillSentence(task.sentence.ko))
    }
  }

  const submitKeyboard = () => {
    if (complete) return
    const norm = normalizeGapAnswer(typed)
    if (norm === NULL_PARTICLE) {
      answer(NULL_PARTICLE)
      return
    }
    // Falls jemand versehentlich Nomen + Partikel zusammen eintippt (z. B. 학교에 statt 에)
    if (!checkGap(norm, gap) && !gap.base && gap.noun && norm.startsWith(gap.noun)) {
      const rest = norm.slice(gap.noun.length)
      const restNorm = normalizeGapAnswer(rest)
      if (checkGap(restNorm, gap)) {
        answer(restNorm)
        return
      }
    }
    answer(norm)
  }

  const finish = () => onDone({ task, ok: okList.every(Boolean), given })

  const rootRef = useRef<HTMLDivElement>(null)
  // Tasten: 1–4 wählen, Enter = weiter
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      // ausgeblendet (anderer Tab/Übungsart): keine Tasten abfangen
      if (!rootRef.current?.getClientRects().length) return
      if (complete && e.key === 'Enter') {
        e.preventDefault()
        finish()
      } else if (!complete && (task.kind === 'choice' || task.kind === 'form')) {
        const n = LETTERS.indexOf(e.key)
        const opts = task.options[step]
        if (n >= 0 && opts?.[n]) answer(opts[n])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const gapChapter = chapterOf(gap.particle)
  const usage = gap.particle === task.sentence.particle ? gapChapter.lessons.find((l) => l.id === task.sentence.lesson)?.rule : undefined
  const tips = [formTip(gap, false), task.sentence.tip, usage ?? `Gesucht: ${gapChapter.name} – ${gapChapter.short}.`].filter((t): t is string => !!t)

  const contractionLabel = gap.contractionHint ?? (gap.base ? `${gap.base} + ${gap.particle === 'ga' ? '가' : '의'}` : undefined)
  const writeTarget = gap.answer === NULL_PARTICLE ? gap.noun : gap.base || !gap.noun ? gap.answer : gap.noun + gap.answer

  const altNotes = complete
    ? task.ask
        .map((gi, k) => {
          const g = parsed.gaps[gi]
          if (!okList[k] || !isAcceptedAlt(given[k], g)) return null
          return g.altNote ?? `Auch \`${g.answer}\` passt an dieser Stelle.`
        })
        .filter((x): x is string => !!x)
    : []
  const uniqueAltNotes = [...new Set(altNotes)]

  return (
    <div ref={rootRef} className="space-y-4">
      <div className="card fade-up p-5 sm:p-6">
        <p className="label mb-2 text-center">
          {task.kind === 'form'
            ? 'Welche Form passt?'
            : task.kind === 'write'
              ? 'Schreibe die fehlende Partikel'
              : task.kind === 'keyboard'
                ? gap.base
                  ? 'Tippe die verschmolzene Form'
                  : 'Tippe die fehlende Partikel'
                : 'Welche Partikel gehört in die Lücke?'}
          {task.ask.length > 1 && !complete && ` · Lücke ${step + 1} von ${task.ask.length}`}
        </p>
        <SentenceView parsed={parsed} ask={task.ask} current={complete ? -1 : gapIndex} given={given} okList={okList} complete={complete} newWords={task.newWords} wholeWord={task.kind === 'write'} />
        {(showDe || complete) && <p className="fade-up mt-3 text-center text-label-2">{task.sentence.de}</p>}
        {task.newWords?.length ? <p className="mt-1 text-center text-xs text-label-3">Unterstrichen = unbekanntes Wort, antippen für die Bedeutung</p> : null}
        {!complete && (
          <div className="mt-3 text-center">
            {showTip && (
              <div className="fade-up mx-auto max-w-lg space-y-1 rounded-2xl bg-yellow/15 p-3 text-left text-sm">
                {tips.map((t) => <p key={t} className="flex gap-2"><Lightbulb size={15} className="mt-0.5 shrink-0 text-orange" /> {t}</p>)}
              </div>
            )}
            {!showDe && (
              <button className={`text-sm font-medium text-blue ${showTip ? 'mt-2' : ''}`} onClick={() => { setShowTip(true); setShowDe(true) }}>
                <Lightbulb size={14} className="inline" /> {showTip ? 'Übersetzung anzeigen' : 'Tipp & Übersetzung anzeigen'}
              </button>
            )}
          </div>
        )}
      </div>

      {!complete && (task.kind === 'choice' || task.kind === 'form') && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {task.options[step]?.map((o, n) => (
            <button key={o} className="btn-soft !py-3.5 !text-lg" lang={o === NULL_PARTICLE ? undefined : 'ko'} onClick={() => answer(o)}>
              <span className="mr-1 hidden text-xs text-label-3 sm:inline">{n + 1}</span>
              {o === NULL_PARTICLE ? NULL_BUTTON_LABEL : o}
            </button>
          ))}
        </div>
      )}

      {!complete && task.kind === 'keyboard' && (
        <div className="card space-y-3 p-4 sm:p-5">
          {contractionLabel ? (
            <p className="text-center text-sm font-medium text-blue">Kontraktion: [{contractionLabel}]</p>
          ) : gap.noun ? (
            <p lang="ko" className="text-center text-2xl font-bold">
              {gap.noun} <span className="text-blue">+ ___</span>
            </p>
          ) : null}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitKeyboard()
            }}
            className="mx-auto flex max-w-md gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              lang="ko"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={gap.base ? 'Kurzform eingeben …' : 'Partikel (oder leer für ∅) …'}
              className="input flex-1 text-center text-xl font-semibold"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            <button type="submit" className="btn-primary shrink-0 px-5">
              Bestätigen
            </button>
          </form>
          <p className="text-center text-xs text-label-3">
            Keine Partikel nötig? Leer bestätigen oder <code className="rounded bg-fill-3 px-1">-</code> / <code className="rounded bg-fill-3 px-1">0</code> / <code className="rounded bg-fill-3 px-1">x</code> / <code className="rounded bg-fill-3 px-1">∅</code> eingeben.
          </p>
        </div>
      )}

      {!complete && task.kind === 'write' && (
        <div className="card p-4 sm:p-5">
          <div className="mb-3 text-center">
            <p className="text-base text-label-2">{contractionLabel ? 'Schreib die verschmolzene Form' : 'Schreib das ganze Wort mit Partikel'}</p>
            <p lang="ko" className="mt-1 text-4xl font-bold">
              {contractionLabel ? `[${contractionLabel}]` : <>{gap.noun} <span className="text-blue">+ ?</span></>}
            </p>
          </div>
          <HangulCanvas
            key={`${task.key}-${step}`}
            target={writeTarget}
            testMode
            onResult={(correct, info) => {
              setWriteDone(true)
              const read = info?.read ?? ''
              writeRead.current = read
              const matchedAlt = !correct
                ? (gap.accepted ?? []).find((a) => normalizeGapAnswer(gap.base || !gap.noun ? a : gap.noun + a) === normalizeGapAnswer(read))
                : undefined
              writeAlt.current = matchedAlt ?? null
              writeOk.current = correct || !!matchedAlt
            }}
            onRevise={(correct) => { writeOk.current = correct }}
            onNext={() => answer(writeAlt.current ?? (writeOk.current ? gap.answer : writeRead.current || '?'), writeOk.current)}
            nextLabel={step + 1 < task.ask.length ? 'Nächste Lücke' : 'Auswertung'}
          />
          {!writeDone && !gap.base && (
            <div className="mt-3 flex justify-center">
              <button type="button" className="btn-soft !min-h-9 !px-3.5 !py-1.5 text-xs" onClick={() => answer(NULL_PARTICLE)}>
                Leer abschicken: {NULL_BUTTON_LABEL}
              </button>
            </div>
          )}
          {writeDone && gap.accept.length > 1 && (
            <p className="mt-2 text-center text-xs text-label-2">Auch richtig: <span lang="ko">{gap.accept.filter((a) => a !== gap.answer).map((a) => (gap.base || !gap.noun ? a : gap.noun + a)).join(', ')}</span></p>
          )}
        </div>
      )}

      {complete && (
        <div className={`card fade-up space-y-3 p-5 ${allOk ? '' : 'border border-red/30'}`}>
          <p className={`flex items-center gap-2 font-semibold ${allOk ? 'text-green' : 'text-red'}`}>
            {allOk ? <Check size={18} /> : <X size={18} />} {allOk ? 'Richtig!' : 'Nicht ganz'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button className="flex items-center gap-2 text-left text-xl font-semibold" lang="ko" onClick={() => speak(fillSentence(task.sentence.ko))}>
              {fillSentence(task.sentence.ko)} <Volume2 size={16} className="shrink-0 text-label-3" />
            </button>
            <SlowButton text={fillSentence(task.sentence.ko)} className="btn-soft !min-h-9 !px-2.5 !py-1 text-xs" />
          </div>
          {uniqueAltNotes.map((note) => (
            <div key={note} className="rounded-xl bg-green/10 px-3 py-2 text-sm text-label">
              {renderInlineCode(note)}
            </div>
          ))}
          {task.sentence.explanation && (
            <div className="rounded-xl bg-fill-4 px-3 py-2 text-sm text-label-2">
              {renderInlineCode(task.sentence.explanation)}
            </div>
          )}
          {!allOk && (
            <ul className="space-y-1 text-sm text-label-2">
              {task.ask.map((gi, k) => okList[k] ? null : <li key={gi}>• {explainGap(parsed.gaps[gi], given[k])}</li>)}
            </ul>
          )}
          <div className="flex justify-end">
            <button className="btn-primary" onClick={finish} autoFocus>{last ? finishLabel ?? 'Auswertung' : 'Weiter'} <ArrowRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  )
}

function explainGap(g: Gap, given: string): string {
  const right = g.answer === NULL_PARTICLE ? `${g.noun} (${NULL_BUTTON_LABEL})` : g.base || !g.noun ? g.answer : `${g.noun}${g.answer}`
  const tip = formTip(g) || `${chapterOf(g.particle).forms} = ${chapterOf(g.particle).short}.`
  const particlePart = given && !g.base && g.noun && given.startsWith(g.noun) ? given.slice(g.noun.length) : given
  const wrongFam = particlePart && !g.base && particlePart !== NULL_PARTICLE ? familyOf(particlePart) : null
  const why = wrongFam && wrongFam !== g.particle ? `${chapterOf(wrongFam).forms} = ${chapterOf(wrongFam).short}; hier passt ${chapterOf(g.particle).forms} (${chapterOf(g.particle).short}).` : tip
  const read = given && given !== '?' && given !== NULL_PARTICLE && given.length > g.answer.length ? `Gelesen wurde ${given}. ` : ''
  return `${read}Richtig ist ${right}${g.accept.length > 1 ? ` (auch: ${g.accept.filter((a) => a !== g.answer).join(', ')})` : ''}. ${why}`
}

/** Neues Wort im Satz: gepunktet unterstrichen, Antippen zeigt die Bedeutung */
function NewWordMark({ text, word }: { text: string; word: NewWord }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative inline-block">
      <button
        type="button"
        className="underline decoration-blue decoration-dotted decoration-2 underline-offset-[6px]"
        onClick={() => setOpen((o) => !o)}
        aria-label={`${word.ko}: ${word.de}`}
      >
        {text}
      </button>
      {open && (
        <span className="fade-up absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-xl bg-label px-2.5 py-1 text-sm font-medium text-page shadow-lg">
          {word.ko} = {word.de}
        </span>
      )}
    </span>
  )
}

/** Text eines Satzteils, neue Wörter markiert */
function MarkedText({ text, words }: { text: string; words?: NewWord[] }) {
  if (!words?.length) return <>{text}</>
  const lemmas = words.map((w) => ({ w, l: { ko: w.ko, kind: w.kind } }))
  return (
    <>
      {text.split(/(\s+)/).map((t, i) => {
        const clean = t.replace(/[.,!?…·"“”„'()~\-]/g, '')
        const hit = clean && lemmas.find((x) => x.l.ko === clean || covers(clean, x.l))
        return hit ? <NewWordMark key={i} text={t} word={hit.w} /> : <span key={i}>{t}</span>
      })}
    </>
  )
}

function SentenceView({ parsed, ask, current, given, okList, complete, newWords, wholeWord }: {
  parsed: ReturnType<typeof parseSentence>; ask: number[]; current: number; given: string[]; okList: boolean[]; complete: boolean; newWords?: NewWord[]
  /** Schreib-Aufgabe: das Wort vor der Lücke wird mitgeschrieben und steht deshalb in der Lücke */
  wholeWord?: boolean
}) {
  /** Steht vor diesem Textteil eine abgefragte Lücke, deren Wort mitgeschrieben wird? → Wort aus dem Text nehmen */
  const nounOfNext = (k: number) => {
    const next = parsed.parts[k + 1]
    if (!wholeWord || !next || !('gap' in next) || !ask.includes(next.gap)) return ''
    const g = parsed.gaps[next.gap]
    return g.base ? '' : g.noun
  }
  return (
    <p lang="ko" className="text-center text-2xl font-semibold leading-[2.8rem] sm:text-3xl sm:leading-[3.2rem]">
      {parsed.parts.map((part, k) => {
        if ('text' in part) {
          const noun = nounOfNext(k)
          const text = noun && part.text.endsWith(noun) ? part.text.slice(0, -noun.length) : part.text
          return <span key={k}><MarkedText text={text} words={newWords} /></span>
        }
        const g = parsed.gaps[part.gap]
        const pos = ask.indexOf(part.gap)
        if (pos < 0) return g.answer === NULL_PARTICLE ? null : <span key={k} className="text-label-2">{g.answer}</span>
        const word = wholeWord && !g.base ? g.noun : ''
        const ans = given[pos]
        const hint = g.contractionHint ?? (g.base ? `${g.base} + ${g.particle === 'ga' ? '가' : '의'}` : undefined)
        if (ans !== undefined) {
          const ok = okList[pos]
          const usedPart = ok && isAcceptedAlt(ans, g) ? normalizeGapAnswer(ans) : g.answer
          const rightDisplay = usedPart === NULL_PARTICLE ? (word ? `${word} (∅)` : '∅') : `${word}${usedPart}`
          const solutionDisplay = g.answer === NULL_PARTICLE ? (word ? `${word} (∅)` : '∅') : `${word}${g.answer}`
          return (
            <span key={k} className={`mx-0.5 rounded-lg px-1.5 ${ok ? 'bg-green/15 text-green' : 'bg-red/15 text-red'}`}>
              {ok ? rightDisplay : <><s className="opacity-60">{ans}</s>{complete && <span className="ml-1 text-green">{solutionDisplay}</span>}</>}
            </span>
          )
        }
        const active = part.gap === current
        return (
          <span key={k} className="mx-1 inline-flex flex-col items-center align-middle">
            {hint && (
              <span className="mb-0.5 whitespace-nowrap rounded-md bg-blue/10 px-1.5 py-0.5 font-sans text-xs font-medium leading-tight text-blue">
                [{hint}]
              </span>
            )}
            <span className={`inline-flex min-w-12 items-center justify-center rounded-lg border-2 border-dashed px-2 ${word ? 'text-2xl leading-10 sm:text-3xl' : 'text-base leading-8'} ${active ? 'border-blue bg-blue/10 text-blue' : 'border-separator text-label-3'}`}>
              {word ? `${word} + ?` : hint ? '___' : '?'}
            </span>
          </span>
        )
      })}
    </p>
  )
}

function TranslateTask({ task, onDone, last, finishLabel, selfCheck }: {
  task: Task; onDone: (answer: string, selfOk?: boolean) => void; last: boolean; finishLabel?: string; selfCheck?: boolean
}) {
  const [tip, setTip] = useState(false)
  /** Selbstkontrolle: abgegebene Antwort (mit Bild der Handschrift), danach Mustersatz und eigene Einschätzung */
  const [submitted, setSubmitted] = useState<SentenceResult | null>(null)
  const model = fillSentence(task.sentence.ko)
  const submit = (r: SentenceResult) => {
    if (!selfCheck) return onDone(r.text)
    setSubmitted(r)
    speak(model)
  }
  const particles = [...new Set(parseSentence(task.sentence.ko).gaps.map((g) => chapterOf(g.particle).forms))]
  useEffect(() => {
    speakGerman(task.sentence.de)
    // nur beim Erscheinen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (submitted !== null) {
    const exact = sameSentence(submitted.text, model)
    return (
      <div className="card fade-up space-y-4 p-5 sm:p-6">
        <p className="label text-center">{exact ? 'Genau wie der Mustersatz' : 'Vergleiche mit dem Mustersatz'}</p>
        <p className="text-center text-lg text-label-2">{task.sentence.de}</p>
        <div className="space-y-2 rounded-2xl bg-fill-4 p-4">
          <p className="text-xs text-label-3">Deine Antwort{submitted.via === 'inputtools' ? ' (so gelesen)' : ''}</p>
          {submitted.text ? (
            <p lang="ko" className={`text-xl ${exact ? 'font-semibold text-green' : ''}`}>{submitted.text}</p>
          ) : (
            <p className="text-sm text-label-2">{submitted.via === 'none' ? 'Deine Schrift ließ sich gerade nicht lesen – vergleiche selbst.' : '(keine Antwort)'}</p>
          )}
          {submitted.image && !exact && <img src={submitted.image} alt="Deine Handschrift" className="max-h-24 rounded-lg bg-white p-1" />}
          <p className="pt-2 text-xs text-label-3">Mustersatz</p>
          <div className="flex flex-wrap items-center gap-2">
            <button lang="ko" className="flex items-center gap-2 text-left text-xl font-semibold" onClick={() => speak(model)}>{model} <Volume2 size={16} className="text-label-3" /></button>
            <SlowButton text={model} className="btn-soft !min-h-9 !px-2.5 !py-1 text-xs" />
          </div>
          {!exact && <p className="text-xs text-label-3">Andere Wortstellung oder Wörter können auch richtig sein – wichtig sind die Partikeln. Falsch gelesen? Dann zählt, was du gemeint hast.</p>}
        </div>
        {exact ? (
          <button className="btn-green w-full !py-3" onClick={() => onDone(submitted.text, true)} autoFocus><Check size={16} /> {last ? 'Richtig · Auswertung' : 'Richtig · weiter'}</button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-red !py-3" onClick={() => onDone(submitted.text, false)}><X size={16} /> Nicht ganz</button>
            <button className="btn-green !py-3" onClick={() => onDone(submitted.text, true)} autoFocus><Check size={16} /> {last ? 'Richtig · Auswertung' : 'Hatte ich richtig'}</button>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="card fade-up space-y-4 p-5 sm:p-6">
      <p className="label text-center">Schreib den Satz auf Koreanisch · {selfCheck ? 'danach vergleichst du mit dem Mustersatz' : 'Gemini bewertet am Ende'}</p>
      <p className="text-center text-2xl font-semibold">{task.sentence.de}</p>
      {task.newWords?.length ? (
        <p className="text-center text-xs text-label-3">Neue Wörter: <span lang="ko">{task.newWords.map((v) => `${v.ko} = ${v.de}`).join(' · ')}</span></p>
      ) : null}
      <SentenceWriter
        expected={model}
        onSubmit={submit}
        submitLabel={selfCheck ? 'Vergleichen' : last ? finishLabel ?? 'Auswertung' : 'Weiter'}
        slots={task.level <= 3 ? model.split(/\s+/).filter(Boolean).length : undefined}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {tip ? (
          <p className="text-sm text-label-2"><Lightbulb size={14} className="inline text-orange" /> Partikeln im Satz: <span lang="ko">{particles.join(', ')}</span></p>
        ) : (
          <button className="text-sm font-medium text-blue" onClick={() => setTip(true)}><Lightbulb size={14} className="inline" /> Tipp anzeigen</button>
        )}
        <button className="text-sm font-medium text-label-2" onClick={() => submit({ text: '', via: 'keyboard' })}>Weiß ich nicht</button>
      </div>
    </div>
  )
}

// ---------- Training mit KI-Sätzen, Auswertung, neuen Wörtern ----------

const NEW_WORDS_FOLDER = 'Partikel-Trainer'

function TrainSession({ particles: selection, duel, onExit }: { particles: ParticleId[]; duel?: ParticleDuel; onExit: () => void }) {
  const app = useApp()
  const { particles, updateParticles, settings } = app
  // Nur Wörter aus aktiv gelernten Ordnern (pausierte Ordner bleiben außen vor) – für Satzauswahl und KI
  const words = useMemo(() => activeOnly(app.words, app.folders), [app.words, app.folders])
  const toast = useToast()
  const key = settings.geminiApiKey.trim()
  const { inputMode, translationsOn } = useParticlePrefs(Boolean(key))
  const level = effectiveLevel(particles)
  const [phase, setPhase] = useState<'prepare' | 'run' | 'done'>('prepare')
  // Wortschatz-Regeln dieser Runde: nur eigene Wörter, neue Wörter je Stufe begrenzt (Aufbau-Modus bei kleinem Wortschatz)
  const size = vocabSize(words)
  const budget = settings.particleNewWords ? newWordBudget(level, size) : { perRound: 0, perSentence: 1, buildUp: false }
  const [tasks, setTasks] = useState<Task[]>([])
  const [round, setRound] = useState(0)
  const [answered, setAnswered] = useState<Answered[]>([])
  const [translations, setTranslations] = useState<TranslationAnswer[]>([])
  const [grades, setGrades] = useState<TranslationGrade[] | null>(null)
  const [grading, setGrading] = useState(false)
  const stateRef = useRef(particles)
  stateRef.current = particles

  // Vorbereiten: Duell startet direkt mit den 10 Duell-Sätzen; reguläres Training erzeugt mit Key bei Bedarf neue Sätze
  useEffect(() => {
    let alive = true
    const rv = makeRoundVocab(words, GLOSSARY, budget)
    const permissiveRv = makeRoundVocab(words, GLOSSARY, { perRound: 9999, perSentence: 999 })
    const tappableOf = (s: PoolSentence) => permissiveRv.newOf(s) ?? []

    if (duel) {
      const t = buildDuelRound(duel, { level, inputMode, tappableOf })
      const fresh = t.flatMap((x) => x.newWords ?? []).map((w) => ({ korean: w.ko, german: w.de }))
      void prepareRound(t.map((x) => fillSentence(x.sentence.ko)), fresh).then(() => {
        if (!alive) return
        setTasks(t)
        setPhase('run')
      })
      return () => {
        alive = false
      }
    }

    const build = (st = stateRef.current) => {
      if (!alive) return
      const t = buildRound(st, selection, {
        n: 10,
        level,
        hasKey: !!key,
        translate: translationsOn,
        inputMode,
        fillUp: true,
        tappableOf,
        vocab: rv,
      })
      // Aussprache schon während der Wartezeit erzeugen: alle Sätze und neuen Wörter, auf den ersten Satz kurz warten
      const fresh = t.flatMap((x) => x.newWords ?? []).map((w) => ({ korean: w.ko, german: w.de }))
      void prepareRound(t.filter((x) => x.kind !== 'translate').map((x) => fillSentence(x.sentence.ko)), fresh).then(() => {
        if (!alive) return
        setTasks(t)
        setPhase('run')
      })
    }
    const unseen = stateRef.current.ai.filter((s) => selection.includes(s.particle) && s.level === level && !stateRef.current.stats[s.id] && rv.newOf(s)).length
    if (!key || unseen >= 8) {
      build()
      return
    }
    // Mehr Sätze anfordern als nötig: was die Wortprüfung nicht besteht, fällt weg
    const avoid = stateRef.current.ai.filter((s) => selection.includes(s.particle)).slice(-30).map((s) => fillSentence(s.ko))
    generateSentences(key, { particles: selection, level, count: 15, vocab: pickVocab(words), newWords: { ...budget, need: size.need }, avoid })
      .then(({ sentences }) => {
        if (!alive) return
        let next = stateRef.current
        if (sentences.length) {
          next = { ...next, ai: [...next.ai, ...sentences].slice(-MAX_AI) }
          updateParticles((s) => ({ ...s, ai: [...s.ai, ...sentences].slice(-MAX_AI) }))
        }
        build(next)
      })
      .catch(() => {
        if (!alive) return
        toast.show({ kind: 'info', key: 'particle-ai', title: 'Sätze aus dem eingebauten Pool', text: 'Neue KI-Sätze ließen sich gerade nicht erstellen.', duration: 4000 })
        build()
      })
    return () => {
      alive = false
    }
    // eine Vorbereitung je Runde
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  const finish = (results: TaskResult[], ans: Answered[], tr: TranslationAnswer[]) => {
    // Ohne Key: Übersetzungen nach eigener Einschätzung werten
    const self = tr.filter((t) => t.selfOk !== undefined).map((t) => ({ sentence: t.task.sentence, ok: !!t.selfOk, level: t.task.level }))
    updateParticles((s) => recordResults(s, [...results, ...self]))
    setAnswered(ans)
    setTranslations(tr)
    setGrades(null)
    setPhase('done')
    if (tr.length && key && tr.every((t) => t.selfOk === undefined)) {
      setGrading(true)
      gradeTranslations(key, tr.map((t) => ({ de: t.task.sentence.de, expected: fillSentence(t.task.sentence.ko), answer: t.answer })))
        .then((g) => {
          setGrades(g)
          updateParticles((s) => recordResults(s, tr.map((t, k) => ({ sentence: t.task.sentence, ok: g[k].ok, level: t.task.level }))))
        })
        .catch(() => toast.show({ kind: 'error', key: 'particle-grade', title: 'Bewertung nicht möglich', text: 'Die Übersetzungen konnten gerade nicht bewertet werden.', duration: 5000 }))
        .finally(() => setGrading(false))
    }
  }

  if (phase === 'prepare') {
    return (
      <div className="card fade-up flex flex-col items-center gap-3 p-8 text-center">
        <Loader2 className="animate-spin text-blue" size={28} />
        <p className="font-semibold">{duel ? `${duel.title} wird vorbereitet …` : 'Übungssätze werden erstellt …'}</p>
        <p className="text-sm text-label-2">
          {duel ? duel.subtitle : `Aus deinen eigenen Wörtern, Stufe ${level} (${LEVEL_NAMES[level - 1]}).`}
        </p>
      </div>
    )
  }

  // Alle neuen Wörter dieser Runde (für Vorstellung und „Behalten?“; bei „Neue Wörter aus“ nur auf Wunsch)
  const roundNew: NewWord[] = []
  if (duel || settings.particleNewWords) {
    for (const t of tasks) for (const w of t.newWords ?? []) if (!roundNew.some((x) => x.ko === w.ko)) roundNew.push(w)
  }

  const filledUp = !duel && tasks.some((t) => t.filledUp)

  const buildUpNote = !duel && budget.buildUp && (
    <div className="flex items-start gap-2 rounded-2xl bg-blue/10 px-3 py-2.5 text-sm">
      <Sparkles size={16} className="mt-0.5 shrink-0 text-blue" />
      <span>
        Dein Wortschatz ist noch klein ({size.total} Wörter, {size.nouns} Nomen, {size.verbs} Verben/Adjektive). Für gute Sätze braucht es etwa 40 –
        deshalb kommen in jeder Runde ein paar neue Wörter dazu{size.need === 'verb' ? ', vor allem Verben' : size.need === 'noun' ? ', vor allem Nomen' : ''}.
      </span>
    </div>
  )

  if (phase === 'run' && !tasks.length) {
    return (
      <div className="card fade-up space-y-3 p-6 text-center">
        <p className="font-semibold">Keine passenden Sätze</p>
        <p className="text-sm text-label-2">
          Für diese Auswahl gibt es gerade keinen Satz, der nur aus deinen Wörtern besteht
          {settings.particleNewWords ? '.' : ' – und neue Wörter sind ausgeschaltet (Einstellungen → Partikel-Trainer).'}
          {' '}Füge mehr Wörter hinzu oder wähle weitere Partikeln.
        </p>
        <button className="btn-soft mx-auto" onClick={onExit}>Zurück</button>
      </div>
    )
  }

  if (phase === 'run') {
    return (
      <div className="space-y-3">
        {round === 0 && buildUpNote}
        {filledUp && (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue/10 px-3 py-1 text-xs font-medium text-blue">
              <Sparkles size={13} /> Mit A1-Basis aufgefüllt
            </span>
          </div>
        )}
        {!duel && !key && round === 0 && (
          <div className="flex items-center gap-2 rounded-2xl bg-fill-4 px-3 py-2 text-xs text-label-2">
            <KeyRound size={14} className="shrink-0" />
            <span className="flex-1">Sätze aus dem eingebauten Pool, Übersetzungen prüfst du selbst. Mit Gemini-Key entstehen Sätze aus deinen eigenen Wörtern, und Gemini bewertet deine Übersetzungen.</span>
            <button className="font-medium text-blue" onClick={() => navigate('/einstellungen/ki')}>Key hinzufügen</button>
          </div>
        )}
        <Session
          key={round}
          tasks={tasks}
          title={duel ? `Duell · ${duel.title}` : selection.length === 1 ? `Training · ${chapterOf(selection[0]).forms}` : `Gemischt · ${selection.length} Partikeln`}
          subtitle={duel ? duel.subtitle : `Stufe ${level}`}
          onFinish={finish}
          onCancel={onExit}
          selfCheck={!key}
          suppressWordPopup={!!duel}
        />
      </div>
    )
  }

  const okCount = answered.filter((a) => a.ok).length + (grades ? grades.filter((g) => g.ok).length : translations.filter((t) => t.selfOk).length)
  const total = answered.length + translations.length
  const wrong = answered.filter((a) => !a.ok)
  return (
    <div className="space-y-4">
      <div className="card fade-up space-y-2 p-6 text-center">
        <div className="pop-in mx-auto flex size-14 items-center justify-center rounded-full bg-blue/15 text-blue">
          {duel ? <Swords size={26} /> : <Sparkles size={26} />}
        </div>
        <p className="text-3xl font-bold tabular-nums">{okCount} / {total}</p>
        <p className="text-sm text-label-2">
          {grading ? 'Übersetzungen werden bewertet …' : translations.length && !grades && key ? 'Übersetzungen nicht bewertet' : 'richtig'}
          {' · '}Stufe jetzt {effectiveLevel(particles)} ({LEVEL_NAMES[effectiveLevel(particles) - 1]})
          {effectiveLevel(particles) !== level && (effectiveLevel(particles) > level ? ' – aufgestiegen!' : ' – etwas leichter')}
        </p>
      </div>

      {translations.length > 0 && (
        <div className="card divide-y divide-separator">
          <p className="label px-5 pt-4 pb-2">Übersetzungen</p>
          {translations.map((t, k) => {
            const g = grades?.[k] ?? (t.selfOk !== undefined ? { ok: t.selfOk, feedback: 'Selbst eingeschätzt' } as TranslationGrade : undefined)
            return (
              <div key={t.task.key} className="space-y-1 px-5 py-3 text-sm">
                <p className="font-medium">{t.task.sentence.de}</p>
                <p lang="ko" className="flex items-center gap-2">
                  {grading ? <Loader2 size={14} className="animate-spin" /> : g ? (g.ok ? <Check size={14} className="text-green" /> : <X size={14} className="text-red" />) : null}
                  <span className={g && !g.ok ? 'text-red' : ''}>{t.answer || '(keine Antwort)'}</span>
                </p>
                {g?.feedback && <p className="text-label-2">{g.feedback}</p>}
                <p lang="ko" className="text-label-3">Muster: {fillSentence(t.task.sentence.ko)}{g?.corrected && !g.ok && g.corrected !== fillSentence(t.task.sentence.ko) ? ` · Verbessert: ${g.corrected}` : ''}</p>
              </div>
            )
          })}
        </div>
      )}

      {wrong.length > 0 && (
        <div className="card divide-y divide-separator">
          <p className="label px-5 pt-4 pb-2">Zum Merken</p>
          {wrong.map((a) => (
            <button key={a.task.key} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-fill-4" onClick={() => speak(fillSentence(a.task.sentence.ko))}>
              <span className="min-w-0 flex-1">
                <span lang="ko" className="block font-semibold">{fillSentence(a.task.sentence.ko)}</span>
                <span className="block text-sm text-label-2">{a.task.sentence.de}</span>
                {a.task.sentence.explanation && (
                  <span className="mt-0.5 block text-xs text-label-3">{renderInlineCode(a.task.sentence.explanation)}</span>
                )}
              </span>
              <Volume2 size={16} className="shrink-0 text-label-3" />
            </button>
          ))}
        </div>
      )}

      <NewWords candidates={roundNew} />

      <div className="flex flex-wrap justify-end gap-2">
        <button className="btn-soft" onClick={onExit}>Fertig</button>
        <button className="btn-primary" onClick={() => { setPhase('prepare'); setRound((r) => r + 1) }}><RotateCcw size={16} /> Nächste Runde</button>
      </div>
    </div>
  )
}

/** Neue Wörter dieser Runde behalten: alle vorausgewählt, Ordner „Partikel-Trainer“ */
function NewWords({ candidates: all }: { candidates: NewWord[] }) {
  const { words, folders, addFolder, addWords } = useApp()
  const candidates = useMemo(() => {
    const known = new Set(words.map((w) => w.korean))
    return all.filter((c) => !known.has(c.ko))
    // nur beim Erscheinen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all])
  const [picked, setPicked] = useState<Set<string>>(() => new Set(candidates.map((c) => c.ko)))
  const [saved, setSaved] = useState(0)
  if (!candidates.length) return null
  if (saved) return <div className="card p-4 text-sm text-green"><Check size={16} className="inline" /> {saved} neue Wörter im Ordner „{NEW_WORDS_FOLDER}“ gespeichert.</div>
  const save = () => {
    let folderId = folders.find((f) => f.name === NEW_WORDS_FOLDER && f.parentId === null)?.id ?? null
    if (!folderId) folderId = addFolder(NEW_WORDS_FOLDER, null)
    const now = Date.now()
    const items: WordItem[] = candidates.filter((c) => picked.has(c.ko)).map((c) => ({
      id: crypto.randomUUID(), korean: c.ko, german: c.de, wordType: c.kind === 'verb' ? 'verb' : c.kind === 'noun' ? 'noun' : 'other', tags: ['partikel-übung'],
      createdAt: now, updatedAt: now, stats: newStats(), folderId: folderId ?? undefined,
    }))
    setSaved(addWords(items) || items.length)
  }
  return (
    <div className="card space-y-3 p-5">
      <p className="label">Neue Wörter behalten?</p>
      <p className="text-sm text-label-2">Sie kommen in den Ordner „{NEW_WORDS_FOLDER}“ und zählen ab dann als deine Wörter.</p>
      <div className="space-y-1">
        {candidates.map((c) => (
          <label key={c.ko} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-fill-4">
            <input type="checkbox" className="size-4 accent-[var(--color-blue)]" checked={picked.has(c.ko)} onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(c.ko); else n.delete(c.ko); return n })} />
            <span lang="ko" className="font-semibold">{c.ko}</span>
            <span className="text-sm text-label-2">{c.de}</span>
          </label>
        ))}
      </div>
      <button className="btn-primary" disabled={!picked.size} onClick={save}>In „{NEW_WORDS_FOLDER}“ speichern</button>
    </div>
  )
}
