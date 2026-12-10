import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Captions,
  CaptionsOff,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Snail,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { Badge, Button, Card, IconButton, SegmentedControl, Toggle } from '../../components/ui'
import { WordPopover, type PopoverAnchor, type WordPopoverToken } from '../../components/WordPopover'
import type { BilingualPhrase, Scenario } from '../../data/scenarios'
import { AiAuthError, aiRouter } from '../../lib/aiRouter'
import { stamp } from '../../lib/clock'
import { navigate } from '../../lib/route'
import { speakSentence, stopSpeech } from '../../lib/speech'
import { curatedHint, requestTips } from '../../lib/speaking/coach'
import { LiveClient, LiveUnavailableError } from '../../lib/speaking/liveClient'
import { MicError } from '../../lib/speaking/mic'
import { PttClient } from '../../lib/speaking/pttClient'
import { formatDuration, pickActiveWords, tokenizeSubtitle } from '../../lib/speaking/session'
import { upsertTurn, type CallClient, type CallMode, type CallState, type LevelEvent, type Turn } from '../../lib/speaking/types'
import { lookupWord } from '../../lib/speaking/wordLookup'
import { useApp } from '../../store'
import { CallDebrief } from './CallDebrief'
import { MicButton } from './MicButton'
import { Waveform } from './Waveform'

type Stage = 'ready' | 'active' | 'debrief'

const MODE_OPTIONS = [
  { value: 'live', label: 'Live-Gespräch' },
  { value: 'ptt', label: 'Push-to-Talk' },
] as const

const HANGUL_RE = /[\uAC00-\uD7A3]/

function stateLabel(state: CallState, mode: CallMode, muted: boolean, pttRecording: boolean): string {
  if (state === 'connecting') return 'Verbinde …'
  if (state === 'speaking') return 'Partner spricht …'
  if (state === 'thinking') return 'Denkt nach …'
  if (state === 'ended') return 'Verbindung beendet'
  if (muted) return 'Stummgeschaltet'
  if (mode === 'ptt') return pttRecording ? 'Ich höre zu … loslassen oder tippen zum Senden' : 'Halten oder antippen zum Sprechen'
  return 'Hört zu … sprich einfach los'
}

export function CallScreen({ scenario, onBack }: { scenario: Scenario; onBack: () => void }) {
  const { words, folders, settings, updateSpeaking } = useApp()
  const hasKey = !!settings.geminiApiKey

  const [stage, setStage] = useState<Stage>('ready')
  const [preferredMode, setPreferredMode] = useState<CallMode>('live')
  const [activeMode, setActiveMode] = useState<CallMode>('live')
  // Langsam ist Standard: Live-Stimmen sprechen sonst für A1 zu schnell
  const [slow, setSlow] = useState(true)
  const [muted, setMuted] = useState(false)
  const [callState, setCallState] = useState<CallState>('idle')
  const [level, setLevel] = useState<LevelEvent>({ user: 0, model: 0 })
  const [turns, setTurns] = useState<Turn[]>([])
  const [elapsedSec, setElapsedSec] = useState(0)
  const [showSubtitles, setShowSubtitles] = useState(true)
  const [showHints, setShowHints] = useState(false)
  const [hintPhaseIdx, setHintPhaseIdx] = useState(0)
  const [aiTips, setAiTips] = useState<BilingualPhrase[]>([])
  const [tipsLoading, setTipsLoading] = useState(false)
  const [tipsError, setTipsError] = useState('')
  const [startError, setStartError] = useState('')
  const [callError, setCallError] = useState('')
  const [fallbackNotice, setFallbackNotice] = useState('')
  const [pttRecording, setPttRecording] = useState(false)

  const [popover, setPopover] = useState<{
    token: WordPopoverToken
    anchor: PopoverAnchor
    example?: { ko: string; de: string }
  } | null>(null)
  const [lookupBusy, setLookupBusy] = useState(false)
  const [lookupNotice, setLookupNotice] = useState('')

  const aliveRef = useRef(true)
  const clientRef = useRef<CallClient | null>(null)
  const pttRef = useRef<PttClient | null>(null)
  const unsubsRef = useRef<(() => void)[]>([])
  const turnsRef = useRef<Turn[]>([])
  const tipAbortRef = useRef<AbortController | null>(null)
  const subtitleEndRef = useRef<HTMLDivElement | null>(null)

  const activeWords = useMemo(() => pickActiveWords(words, folders), [words, folders])
  const lookupDictionary = useMemo(
    () => [
      ...words.map((w) => ({ korean: w.korean, german: w.german })),
      ...scenario.keyVocab.map((v) => ({ korean: v.ko, german: v.de })),
    ],
    [words, scenario.keyVocab],
  )

  const detachClient = useCallback(() => {
    for (const u of unsubsRef.current) u()
    unsubsRef.current = []
    clientRef.current?.stop()
    clientRef.current = null
    pttRef.current = null
    setPttRecording(false)
  }, [])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      tipAbortRef.current?.abort()
      detachClient()
      stopSpeech()
    }
  }, [detachClient])

  useEffect(() => {
    if (stage !== 'active') return
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [stage])

  useEffect(() => {
    if (showSubtitles) {
      subtitleEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [turns, showSubtitles])

  const attachClient = useCallback((client: CallClient) => {
    for (const u of unsubsRef.current) u()
    unsubsRef.current = [
      client.on('transcript', (ev) => {
        if (!aliveRef.current) return
        const next = upsertTurn(turnsRef.current, ev)
        turnsRef.current = next
        setTurns(next)
      }),
      client.on('state', (s) => {
        if (!aliveRef.current) return
        setCallState(s)
        if (s === 'thinking' || s === 'speaking' || s === 'ended') {
          setPttRecording(false)
        }
      }),
      client.on('level', (l) => {
        if (!aliveRef.current) return
        setLevel(l)
      }),
      client.on('error', (msg) => {
        if (!aliveRef.current) return
        setCallError(msg)
      }),
    ]
  }, [])

  const startPtt = useCallback(
    async (history: readonly Turn[], slowMode: boolean, mutedMode: boolean) => {
      detachClient()
      const ptt = new PttClient({ scenario, activeWords, slow: slowMode, history })
      ptt.setMuted(mutedMode)
      clientRef.current = ptt
      pttRef.current = ptt
      setActiveMode('ptt')
      attachClient(ptt)
      await ptt.start()
    },
    [activeWords, attachClient, detachClient, scenario],
  )

  const beginCall = async () => {
    if (!hasKey) return
    stopSpeech()
    setStartError('')
    setCallError('')
    setFallbackNotice('')
    setLookupNotice('')
    setAiTips([])
    setTipsError('')
    setHintPhaseIdx(0)
    setElapsedSec(0)
    turnsRef.current = []
    setTurns([])
    setLevel({ user: 0, model: 0 })
    setMuted(false)
    setPopover(null)
    setStage('active')

    if (preferredMode === 'ptt') {
      await startPtt([], slow, false)
      return
    }

    detachClient()
    const live = new LiveClient({
      scenario,
      activeWords,
      slow,
      voice: settings.geminiVoice || 'Kore',
    })
    clientRef.current = live
    pttRef.current = null
    setActiveMode('live')
    attachClient(live)

    try {
      await live.start()
    } catch (e) {
      if (!aliveRef.current) return
      if (e instanceof LiveUnavailableError) {
        setFallbackNotice('Live-Audio ist gerade nicht erreichbar – automatisch zu Push-to-Talk gewechselt.')
        await startPtt(turnsRef.current, slow, false)
        return
      }
      detachClient()
      setStage('ready')
      if (e instanceof MicError || e instanceof AiAuthError) {
        setStartError(e.message)
      } else {
        setStartError(e instanceof Error ? e.message : 'Der Anruf konnte nicht gestartet werden.')
      }
    }
  }

  const switchToPttMidCall = async () => {
    setCallError('')
    setFallbackNotice('Auf Push-to-Talk umgestellt.')
    await startPtt(turnsRef.current, slow, muted)
  }

  const hangUp = () => {
    tipAbortRef.current?.abort()
    detachClient()
    stopSpeech()
    setPopover(null)
    updateSpeaking((s) => ({
      ...s,
      scenarios: {
        ...s.scenarios,
        [scenario.id]: {
          count: (s.scenarios[scenario.id]?.count ?? 0) + 1,
          lastAt: stamp(),
        },
      },
    }))
    setStage('debrief')
  }

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    clientRef.current?.setMuted(next)
  }

  const toggleSlow = () => {
    const next = !slow
    setSlow(next)
    clientRef.current?.setSlow(next)
  }

  const startPttHold = () => {
    const ptt = pttRef.current
    if (!ptt) return
    setCallError('')
    setPttRecording(true)
    void ptt.holdStart().then(() => {
      if (aliveRef.current) setPttRecording(ptt.isRecording)
    })
  }

  const stopPttHold = () => {
    setPttRecording(false)
    void pttRef.current?.holdEnd()
  }

  const handleTokenClick = async (word: string, turn: Turn, el: HTMLElement) => {
    if (!word) return
    setLookupNotice('')
    setLookupBusy(true)
    const token = await lookupWord(word, turn.text, lookupDictionary, aiRouter)
    if (!aliveRef.current) return
    setLookupBusy(false)
    if (!token) {
      setPopover(null)
      setLookupNotice(`Keine Übersetzung für „${word}“ gefunden.`)
      return
    }
    setPopover({
      token,
      anchor: { element: el },
      example: turn.de ? { ko: turn.text, de: turn.de } : undefined,
    })
  }

  const loadAiTips = async () => {
    tipAbortRef.current?.abort()
    const ctrl = new AbortController()
    tipAbortRef.current = ctrl
    setTipsLoading(true)
    setTipsError('')
    try {
      const ideas = await requestTips(scenario, turnsRef.current, aiRouter, ctrl.signal)
      if (!aliveRef.current || ctrl.signal.aborted) return
      setAiTips(ideas)
      if (!ideas.length) setTipsError('Gerade keine passende KI-Idee verfügbar – nutze die Hinweise oben.')
    } catch {
      if (!aliveRef.current || ctrl.signal.aborted) return
      setTipsError('KI-Tipp konnte nicht geladen werden.')
    } finally {
      if (aliveRef.current && !ctrl.signal.aborted) setTipsLoading(false)
    }
  }

  const userTurnCount = useMemo(
    () => turns.filter((t) => t.role === 'user' && t.text.trim().length > 0).length,
    [turns],
  )
  const autoHint = useMemo(() => curatedHint(scenario.hints, userTurnCount), [scenario.hints, userTurnCount])
  const activeHint = scenario.hints[Math.min(hintPhaseIdx, Math.max(0, scenario.hints.length - 1))] ?? autoHint

  if (stage === 'debrief') {
    return (
      <CallDebrief
        scenario={scenario}
        turns={turns}
        durationSec={elapsedSec}
        mode={activeMode}
        onAgain={() => {
          setCallError('')
          setFallbackNotice('')
          setStage('ready')
        }}
        onBack={onBack}
      />
    )
  }

  if (stage === 'ready') {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <div className="flex items-center gap-2">
          <IconButton label="Zurück zu Sprechen" onClick={onBack}>
            <ArrowLeft size={20} />
          </IconButton>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-bold tracking-tight text-label">{scenario.title}</h1>
            <p className="text-sm text-label-2">{scenario.aiRole}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge tone="neutral">{scenario.level}</Badge>
            <Badge tone="accent">{scenario.politeness === 'hamnida' ? '-습니다/ㅂ니다' : '-아요/어요'}</Badge>
          </div>
        </div>

        {!hasKey && (
          <Card className="space-y-3 border-warning/40 bg-warning/10">
            <p className="text-sm font-medium text-label">
              Für Szenario-Calls wird ein Gemini-API-Key benötigt. Du kannst ihn unter Einstellungen → KI &amp; Modelle eintragen.
            </p>
            <Button variant="primary" size="sm" onClick={() => navigate('/einstellungen/ki')}>
              Einstellungen öffnen
            </Button>
          </Card>
        )}

        <Card className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-label-3">Dein Ziel</p>
            <p className="mt-1 text-sm text-label">{scenario.userGoal}</p>
          </div>

          <div className="rounded-2xl border border-separator bg-surface-2 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-label-3">Eröffnungssatz</p>
                <p className="font-ko mt-1 text-lg font-semibold text-label" lang="ko">
                  {scenario.openingLine.ko}
                </p>
                <p className="mt-0.5 text-xs text-label-2">{scenario.openingLine.de}</p>
              </div>
              <IconButton label="Eröffnungssatz vorlesen" variant="secondary" onClick={() => speakSentence(scenario.openingLine.ko)}>
                <Volume2 size={17} />
              </IconButton>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-label-3">Nützliche Sätze</p>
            <div className="space-y-2">
              {scenario.usefulPhrases.slice(0, 4).map((p) => (
                <div key={p.ko} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-ko text-sm font-semibold text-label" lang="ko">
                      {p.ko}
                    </p>
                    <p className="text-xs text-label-2">{p.de}</p>
                  </div>
                  <IconButton label={`${p.ko} vorlesen`} variant="plain" className="h-9 w-9 min-h-9 min-w-9" onClick={() => speakSentence(p.ko)}>
                    <Volume2 size={16} />
                  </IconButton>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {hasKey && (
          <Card className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-sm font-semibold text-label">Gesprächsmodus</span>
              <SegmentedControl<CallMode>
                value={preferredMode}
                onChange={setPreferredMode}
                options={MODE_OPTIONS}
                label="Gesprächsmodus"
                fullWidth
              />
              <p className="text-xs text-label-2">
                {preferredMode === 'live'
                  ? 'Echtzeit-Audio über die Gemini Live API (wechselt bei Verbindungsproblemen automatisch auf Push-to-Talk).'
                  : 'Kontrolliert Zug um Zug sprechen: Mikrofon halten oder antippen, Antwort anhören.'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-separator pt-3">
              <div>
                <p className="text-sm font-semibold text-label">Langsam sprechen (A1)</p>
                <p className="text-xs text-label-2">Extra langsame, besonders klare Aussprache</p>
              </div>
              <Toggle checked={slow} onChange={setSlow} label="Langsam sprechen" />
            </div>

            {startError && (
              <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
                {startError}
              </p>
            )}

            <Button variant="primary" size="lg" fullWidth onClick={() => void beginCall()}>
              <PhoneCall size={18} /> Anruf starten
            </Button>
          </Card>
        )}
      </div>
    )
  }

  // ---------- Stage: active ----------
  const waveLevel = callState === 'speaking' ? level.model : muted ? 0 : level.user
  const waveTone = callState === 'speaking' ? 'success' : muted || callState === 'idle' || callState === 'ended' ? 'neutral' : 'accent'
  const visibleTurns = turns.filter((t) => t.text.trim().length > 0)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Kopfzeile */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-label">{scenario.title}</h1>
          <p className="truncate text-xs text-label-2">{scenario.aiRole}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge tone="neutral">{activeMode === 'live' ? 'Live' : 'Push-to-Talk'}</Badge>
          <Badge tone="accent" className="font-mono">
            {formatDuration(elapsedSec)}
          </Badge>
        </div>
      </div>

      {/* Call-Zentrum (Avatar + Sprachwelle + Status) */}
      <Card className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="relative grid h-20 w-20 place-items-center rounded-full bg-accent-soft text-accent shadow-sm">
          <PhoneCall size={30} />
          {callState === 'connecting' && (
            <span className="absolute inset-0 rounded-full border-2 border-accent/40 animate-ping" aria-hidden />
          )}
        </div>

        <div className="w-full max-w-sm">
          <Waveform level={waveLevel} tone={waveTone} height={68} />
        </div>

        <p className="text-sm font-medium text-label-2" aria-live="polite">
          {stateLabel(callState, activeMode, muted, pttRecording)}
        </p>

        {fallbackNotice && (
          <p className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-medium text-accent">{fallbackNotice}</p>
        )}
        {callError && (
          <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
            {callError}
          </p>
        )}
      </Card>

      {/* Untertitel (ein-/ausblendbar, klickbare Wörter) */}
      {showSubtitles && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-label-3">
              Untertitel · Wort antippen für Übersetzung
            </span>
            {lookupBusy && <Loader2 size={14} className="animate-spin text-accent" aria-label="Wort wird nachgeschlagen" />}
          </div>

          {visibleTurns.length === 0 ? (
            <p className="text-sm text-label-3">
              {callState === 'connecting' ? 'Verbindung wird hergestellt …' : 'Hier erscheinen die gesprochenen Sätze.'}
            </p>
          ) : (
            <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
              {visibleTurns.map((t) => (
                <div
                  key={`${t.role}-${t.id}`}
                  className={`rounded-2xl px-3.5 py-2.5 text-sm ${
                    t.role === 'user' ? 'ml-6 bg-accent-soft/70 text-label' : 'mr-6 bg-surface-2 text-label'
                  }`}
                >
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-label-3">
                    {t.role === 'user' ? 'Du' : 'Partner'}
                  </p>
                  <p className="font-ko flex flex-wrap gap-x-1.5 gap-y-1 text-base leading-relaxed" lang="ko">
                    {tokenizeSubtitle(t.text).map((tok, i) =>
                      tok.word && HANGUL_RE.test(tok.word) ? (
                        <button
                          key={`${tok.text}-${i}`}
                          type="button"
                          onClick={(e) => void handleTokenClick(tok.word, t, e.currentTarget)}
                          className="rounded-md px-0.5 transition hover:bg-accent/15 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {tok.text}
                        </button>
                      ) : (
                        <span key={`${tok.text}-${i}`}>{tok.text}</span>
                      ),
                    )}
                  </p>
                  {t.de && <p className="mt-1 text-xs text-label-2">{t.de}</p>}
                </div>
              ))}
              <div ref={subtitleEndRef} />
            </div>
          )}

          {lookupNotice && <p className="text-xs text-label-2">{lookupNotice}</p>}
        </Card>
      )}

      {/* „Hänge fest / Tipp“-Panel */}
      {showHints && (
        <Card className="space-y-3 border-accent/30 bg-accent-soft/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb size={16} className="text-accent" aria-hidden />
              <span className="text-sm font-semibold text-label">
                {activeHint ? `Tipp: ${activeHint.phase}` : 'Antwort-Ideen'}
              </span>
            </div>
            {scenario.hints.length > 1 && (
              <div className="flex items-center gap-1">
                <IconButton
                  label="Vorherige Tipp-Phase"
                  variant="secondary"
                  className="h-9 w-9 min-h-9 min-w-9"
                  onClick={() => setHintPhaseIdx((i) => (i - 1 + scenario.hints.length) % scenario.hints.length)}
                >
                  <ChevronLeft size={16} />
                </IconButton>
                <span className="px-1 text-xs text-label-2">
                  {Math.min(hintPhaseIdx + 1, scenario.hints.length)}/{scenario.hints.length}
                </span>
                <IconButton
                  label="Nächste Tipp-Phase"
                  variant="secondary"
                  className="h-9 w-9 min-h-9 min-w-9"
                  onClick={() => setHintPhaseIdx((i) => (i + 1) % scenario.hints.length)}
                >
                  <ChevronRight size={16} />
                </IconButton>
              </div>
            )}
          </div>

          {activeHint && (
            <div className="space-y-2">
              {activeHint.ideas.map((idea) => (
                <div key={idea.ko} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                  <div className="min-w-0">
                    <p className="font-ko text-sm font-semibold text-label" lang="ko">
                      {idea.ko}
                    </p>
                    <p className="text-xs text-label-2">{idea.de}</p>
                  </div>
                  <IconButton
                    label={`${idea.ko} vorlesen`}
                    variant="plain"
                    className="h-9 w-9 min-h-9 min-w-9"
                    onClick={() => speakSentence(idea.ko)}
                  >
                    <Volume2 size={16} />
                  </IconButton>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-separator pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-label-2">Passend zum bisherigen Gespräch</span>
              <Button size="sm" variant="secondary" loading={tipsLoading} onClick={() => void loadAiTips()}>
                <Sparkles size={14} /> KI-Tipp laden
              </Button>
            </div>
            {tipsError && <p className="text-xs text-label-2">{tipsError}</p>}
            {aiTips.map((idea) => (
              <div key={idea.ko} className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
                <div className="min-w-0">
                  <p className="font-ko text-sm font-semibold text-label" lang="ko">
                    {idea.ko}
                  </p>
                  <p className="text-xs text-label-2">{idea.de}</p>
                </div>
                <IconButton
                  label={`${idea.ko} vorlesen`}
                  variant="plain"
                  className="h-9 w-9 min-h-9 min-w-9"
                  onClick={() => speakSentence(idea.ko)}
                >
                  <Volume2 size={16} />
                </IconButton>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Steuerung unten */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            size="sm"
            variant={slow ? 'primary' : 'secondary'}
            aria-pressed={slow}
            onClick={toggleSlow}
          >
            <Snail size={16} /> Langsam
          </Button>
          <Button
            size="sm"
            variant={showSubtitles ? 'primary' : 'secondary'}
            aria-pressed={showSubtitles}
            onClick={() => setShowSubtitles((v) => !v)}
          >
            {showSubtitles ? <Captions size={16} /> : <CaptionsOff size={16} />} Untertitel
          </Button>
          <Button
            size="sm"
            variant={showHints ? 'primary' : 'secondary'}
            aria-pressed={showHints}
            onClick={() => {
              setHintPhaseIdx(Math.min(userTurnCount, Math.max(0, scenario.hints.length - 1)))
              setShowHints((v) => !v)
            }}
          >
            <Lightbulb size={16} /> Tipp
          </Button>
        </div>

        <div className="flex items-center justify-center gap-4">
          {activeMode === 'live' ? (
            <Button
              variant={muted ? 'secondary' : 'primary'}
              size="lg"
              aria-pressed={muted}
              onClick={toggleMute}
            >
              {muted ? <MicOff size={20} /> : <Mic size={20} />}
              {muted ? 'Stumm (ein)' : 'Mikrofon aktiv'}
            </Button>
          ) : (
            <MicButton
              recording={pttRecording}
              busy={callState === 'thinking'}
              disabled={muted || callState === 'ended'}
              level={level.user}
              onStart={startPttHold}
              onStop={stopPttHold}
            />
          )}

          <Button variant="destructive" size="lg" onClick={hangUp} aria-label="Auflegen">
            <PhoneOff size={20} /> Auflegen
          </Button>
        </div>

        {activeMode === 'live' && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => void switchToPttMidCall()}
              className="text-xs font-medium text-accent hover:underline"
            >
              Lieber Zug um Zug? Zu Push-to-Talk wechseln
            </button>
          </div>
        )}
      </Card>

      <WordPopover
        token={popover?.token ?? null}
        anchor={popover?.anchor ?? null}
        example={popover?.example}
        tag="#Sprechen"
        onClose={() => setPopover(null)}
      />
    </div>
  )
}
