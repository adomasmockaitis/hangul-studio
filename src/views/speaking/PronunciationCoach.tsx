import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Ear, RotateCcw, Snail, Volume2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, SegmentedControl, type StatusTone } from '../../components/ui'
import { aiRouter } from '../../lib/aiRouter'
import { stamp } from '../../lib/clock'
import { navigate } from '../../lib/route'
import { speakSentence, speakSlow, stopSpeech } from '../../lib/speech'
import { RATING_LABELS, coachFeedback, evaluateAttempt, transcribeAttempt, type AttemptEvaluation, type DiffCell, type FeedbackResult } from '../../lib/speaking/coach'
import { minimalPairGroups, ruleGroups, sentenceItems, type CoachGroup, type CoachItem, type CoachMode } from '../../lib/speaking/items'
import { MIN_SAMPLES, startRecording, type Recording } from '../../lib/speaking/mic'
import { useApp } from '../../store'
import type { PronunciationRating } from '../../types'
import { MicButton } from './MicButton'
import { Waveform } from './Waveform'

const MODES = [
  { value: 'words', label: 'Wörter & Minimalpaare' },
  { value: 'rules', label: 'Ausspracheregeln' },
  { value: 'sentences', label: 'Sätze aus deinem Wortschatz' },
] as const

const RATING_TONE: Record<PronunciationRating, StatusTone> = { clear: 'success', almost: 'warning', unclear: 'danger' }

const CELL_CLASS: Record<DiffCell['status'], string> = {
  ok: 'text-success',
  wrong: 'rounded bg-danger/15 text-danger',
  missing: 'rounded bg-warning/20 text-warning underline decoration-dotted',
  extra: 'rounded bg-warning/20 text-warning line-through',
}

function DiffRow({ title, cells }: { title: string; cells: DiffCell[] }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wide text-label-3">{title}</span>
      <span className="font-ko text-2xl font-bold tracking-wide" lang="ko">
        {cells.length ? cells.map((c, i) => <span key={i} className={`px-0.5 ${CELL_CLASS[c.status]}`}>{c.ch}</span>) : <span className="text-label-3">–</span>}
      </span>
    </div>
  )
}

type Phase = 'idle' | 'recording' | 'analyzing' | 'result'

export function PronunciationCoach({ onBack }: { onBack: () => void }) {
  const { words, speaking, updateSpeaking, settings } = useApp()
  const hasKey = !!settings.geminiApiKey
  const [mode, setMode] = useState<CoachMode>('words')
  const [groupId, setGroupId] = useState<string>('')
  const [itemKey, setItemKey] = useState<string>('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [level, setLevel] = useState(0)
  const [evaluation, setEvaluation] = useState<AttemptEvaluation | null>(null)
  const [feedback, setFeedback] = useState<FeedbackResult | null>(null)
  const [error, setError] = useState('')

  const recRef = useRef<Recording | null>(null)
  const startingRef = useRef(false)
  const stopWantedRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const aliveRef = useRef(true)

  const groups: CoachGroup[] = useMemo(() => {
    if (mode === 'words') return minimalPairGroups()
    if (mode === 'rules') return ruleGroups()
    const items = sentenceItems(words)
    return items.length ? [{ id: 'sentences', title: 'Deine Sätze', items }] : []
  }, [mode, words])

  const group = groups.find((g) => g.id === groupId) ?? groups[0]
  const item: CoachItem | undefined = group?.items.find((i) => i.key === itemKey) ?? group?.items[0]

  const reset = () => {
    abortRef.current?.abort()
    recRef.current?.cancel()
    recRef.current = null
    setPhase('idle')
    setEvaluation(null)
    setFeedback(null)
    setError('')
    setLevel(0)
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      abortRef.current?.abort()
      recRef.current?.cancel()
      recRef.current = null
      stopSpeech()
    }
  }, [])

  const pick = (g: string, k: string) => {
    reset()
    setGroupId(g)
    setItemKey(k)
  }

  const persist = (key: string, rating: PronunciationRating) => {
    updateSpeaking((s) => ({
      ...s,
      pronunciation: { ...s.pronunciation, [key]: { attempts: (s.pronunciation[key]?.attempts ?? 0) + 1, last: rating, lastAt: stamp() } },
    }))
  }

  const finish = async () => {
    if (startingRef.current) {
      stopWantedRef.current = true
      return
    }
    const rec = recRef.current
    if (!rec || !item) return
    recRef.current = null
    setLevel(0)
    const pcm = rec.stop()
    if (pcm.length < MIN_SAMPLES) {
      setError('Das war zu kurz – halte das Mikrofon beim Sprechen gedrückt oder tippe es an, sprich, und tippe erneut.')
      setPhase('idle')
      return
    }
    setPhase('analyzing')
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      const heard = await transcribeAttempt(pcm, aiRouter, ctrl.signal)
      if (!aliveRef.current || ctrl.signal.aborted) return
      const ev = evaluateAttempt(item.text, heard)
      setEvaluation(ev)
      setPhase('result')
      persist(item.key, ev.rating)
      const fb = await coachFeedback(item.text, ev, aiRouter, ctrl.signal)
      if (aliveRef.current && !ctrl.signal.aborted) setFeedback(fb)
    } catch (e) {
      if (!aliveRef.current || ctrl.signal.aborted) return
      setError(e instanceof Error && e.name !== 'AbortError' ? e.message : 'Die Auswertung hat nicht geklappt. Bitte versuche es noch einmal.')
      setPhase('idle')
    }
  }

  const start = async () => {
    if (!item || startingRef.current || recRef.current) return
    stopSpeech()
    setError('')
    setEvaluation(null)
    setFeedback(null)
    startingRef.current = true
    stopWantedRef.current = false
    try {
      const rec = await startRecording({ onLevel: setLevel, onAutoStop: () => void finish() })
      if (!aliveRef.current) {
        rec.cancel()
        startingRef.current = false
        return
      }
      recRef.current = rec
      setPhase('recording')
    } catch (e) {
      if (aliveRef.current) {
        setError(e instanceof Error ? e.message : 'Das Mikrofon konnte nicht gestartet werden.')
      }
      startingRef.current = false
      return
    }
    startingRef.current = false
    if (stopWantedRef.current) void finish()
  }

  const best = item ? speaking.pronunciation[item.key] : undefined

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück zu Sprechen" onClick={onBack}>
          <ArrowLeft size={20} />
        </IconButton>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-label">Aussprache-Coach</h1>
          <p className="text-sm text-label-2">Hör zu, sprich nach und sieh genau, was verstanden wurde.</p>
        </div>
      </div>

      <SegmentedControl<CoachMode> value={mode} onChange={(m) => { reset(); setMode(m); setGroupId(''); setItemKey('') }} options={MODES} label="Trainingsmodus" fullWidth />

      {!hasKey && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-label-2">
            Für die Auswertung brauchst du einen Gemini-API-Key (Einstellungen → KI &amp; Modelle). Das Referenz-Audio kannst du auch ohne Key anhören.
          </p>
          <Button size="sm" variant="secondary" onClick={() => navigate('/einstellungen/ki')}>
            Einstellungen öffnen
          </Button>
        </Card>
      )}

      {!group || !item ? (
        <Card>
          <EmptyState
            icon={<Ear size={26} />}
            title="Noch keine Sätze"
            description="Füge Wörter (am besten mit Beispielsätzen) zu deinem Wörterbuch hinzu – dann kannst du sie hier sprechen."
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Übungsgruppe">
            {groups.length > 1 &&
              groups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={g.id === group.id}
                  onClick={() => pick(g.id, g.items[0].key)}
                  className={`min-h-11 rounded-full border px-3.5 text-xs font-semibold transition ${g.id === group.id ? 'border-transparent bg-accent text-white' : 'border-separator bg-surface-2 text-label-2 hover:bg-fill-2'}`}
                >
                  {g.title}
                </button>
              ))}
          </div>

          {group.note && <p className="text-sm text-label-2">{group.note}</p>}

          <div className="flex flex-wrap gap-2">
            {group.items.map((it) => {
              const r = speaking.pronunciation[it.key]?.last
              return (
                <button
                  key={it.key}
                  type="button"
                  onClick={() => pick(group.id, it.key)}
                  className={`min-h-11 rounded-2xl border px-3.5 font-ko text-base font-semibold transition ${it.key === item.key ? 'border-accent bg-accent-soft text-accent' : 'border-separator bg-surface-2 text-label hover:bg-fill-2'}`}
                  lang="ko"
                >
                  {it.text}
                  {r && <span aria-hidden className={`ml-1.5 inline-block h-2 w-2 rounded-full ${r === 'clear' ? 'bg-success' : r === 'almost' ? 'bg-warning' : 'bg-danger'}`} />}
                </button>
              )
            })}
          </div>

          <Card className="space-y-5">
            <div className="text-center">
              <p className="font-ko text-4xl font-bold tracking-wide text-label" lang="ko">{item.text}</p>
              {item.spoken && item.spoken !== item.text && (
                <p className="mt-1 text-sm text-label-2">
                  Gesprochen: <span className="font-ko font-semibold text-label" lang="ko">[{item.spoken}]</span>
                </p>
              )}
              {item.de && <p className="mt-1 text-sm text-label-2">{item.de}</p>}
              {best && (
                <p className="mt-2 text-xs text-label-3">
                  {best.attempts}× geübt · zuletzt: {RATING_LABELS[best.last]}
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              <Button variant="secondary" onClick={() => speakSentence(item.text)}>
                <Volume2 size={17} /> Anhören
              </Button>
              <Button variant="secondary" onClick={() => speakSlow(item.text)}>
                <Snail size={17} /> Langsam
              </Button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="w-full max-w-xs">
                <Waveform level={phase === 'recording' ? level : 0} tone={phase === 'recording' ? 'accent' : 'neutral'} height={44} />
              </div>
              <MicButton recording={phase === 'recording'} busy={phase === 'analyzing'} disabled={!hasKey} level={level} onStart={() => void start()} onStop={() => void finish()} />
              <p className="text-xs text-label-3">
                {phase === 'recording' ? 'Ich höre zu … loslassen oder erneut tippen zum Beenden' : phase === 'analyzing' ? 'Wird ausgewertet …' : hasKey ? 'Halten oder antippen und sprechen' : 'Mikrofon benötigt einen API-Key'}
              </p>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}

            {evaluation && (
              <div className="space-y-4 border-t border-separator pt-4" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={RATING_TONE[evaluation.rating]}>{RATING_LABELS[evaluation.rating]}</Badge>
                  <span className="text-xs text-label-3">Ähnlichkeit {Math.round(evaluation.similarity * 100)} %</span>
                </div>
                <div className="space-y-2">
                  <DiffRow title="Ziel" cells={evaluation.diff.target} />
                  <DiffRow title="Gehört" cells={evaluation.diff.heard} />
                </div>
                <p className="text-sm text-label">{feedback ? feedback.text : 'Feedback wird erstellt …'}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={reset}>
                    <RotateCcw size={16} /> Nochmal
                  </Button>
                  {group.items.length > 1 && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        const idx = group.items.findIndex((i) => i.key === item.key)
                        pick(group.id, group.items[(idx + 1) % group.items.length].key)
                      }}
                    >
                      Weiter
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
