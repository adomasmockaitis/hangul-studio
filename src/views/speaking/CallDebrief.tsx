import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Loader2, PhoneCall, Plus, RotateCcw, Sparkles, Volume2 } from 'lucide-react'
import { Badge, Button, Card, IconButton } from '../../components/ui'
import type { Scenario } from '../../data/scenarios'
import { aiRouter } from '../../lib/aiRouter'
import { normalizeKorean } from '../../lib/hangul'
import { speak, speakSentence, stopSpeech } from '../../lib/speech'
import { EMPTY_DEBRIEF, requestDebrief, type Debrief } from '../../lib/speaking/coach'
import { formatDuration, makeSpeakingWordItem } from '../../lib/speaking/session'
import type { CallMode, Turn } from '../../lib/speaking/types'
import { useApp } from '../../store'

export interface CallDebriefProps {
  scenario: Scenario
  turns: readonly Turn[]
  durationSec: number
  mode: CallMode
  onAgain: () => void
  onBack: () => void
}

type DebriefStatus = 'empty' | 'no_key' | 'loading' | 'ready' | 'error'

export function CallDebrief({ scenario, turns, durationSec, mode, onAgain, onBack }: CallDebriefProps) {
  const { words, addWords, settings } = useApp()
  const hasUserSpeech = useMemo(() => turns.some((t) => t.role === 'user' && t.text.trim().length > 0), [turns])
  const hasKey = !!settings.geminiApiKey && aiRouter.hasKey()

  const [status, setStatus] = useState<DebriefStatus>(() => {
    if (!hasUserSpeech) return 'empty'
    if (!hasKey) return 'no_key'
    return 'loading'
  })
  const [debrief, setDebrief] = useState<Debrief>(EMPTY_DEBRIEF)
  const [errorMsg, setErrorMsg] = useState('')
  const [retryTick, setRetryTick] = useState(0)

  const loadDebrief = useCallback(
    async (signal: AbortSignal) => {
      if (!hasUserSpeech) {
        setStatus('empty')
        return
      }
      if (!hasKey) {
        setStatus('no_key')
        return
      }
      setStatus('loading')
      setErrorMsg('')
      try {
        const res = await requestDebrief(scenario, turns, aiRouter, signal)
        if (signal.aborted) return
        setDebrief(res)
        setStatus('ready')
      } catch (e) {
        if (signal.aborted) return
        setErrorMsg(e instanceof Error ? e.message : 'Die Nachbesprechung konnte nicht geladen werden.')
        setStatus('error')
      }
    },
    [hasKey, hasUserSpeech, scenario, turns],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    void loadDebrief(ctrl.signal)
    return () => {
      ctrl.abort()
      stopSpeech()
    }
  }, [loadDebrief, retryTick])

  const knownSet = useMemo(() => {
    const set = new Set<string>()
    for (const w of words) {
      const norm = normalizeKorean(w.korean)
      if (norm) set.add(norm)
    }
    return set
  }, [words])

  const useAiWords = status === 'ready' && debrief.newWords.length > 0
  const displayedWords = useAiWords ? debrief.newWords : scenario.keyVocab

  const unsavedWords = useMemo(
    () => displayedWords.filter((w) => !knownSet.has(normalizeKorean(w.ko))),
    [displayedWords, knownSet],
  )

  const visibleTurns = useMemo(() => turns.filter((t) => t.text.trim().length > 0), [turns])

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <IconButton label="Zurück zu Sprechen" onClick={onBack}>
            <ArrowLeft size={20} />
          </IconButton>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-label">Gespräch beendet</h1>
            <p className="text-sm text-label-2">
              {scenario.title} · {formatDuration(durationSec)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 pt-1">
          <Badge tone="neutral">{mode === 'live' ? 'Live' : 'Push-to-Talk'}</Badge>
          <Badge tone="accent">{visibleTurns.length} Züge</Badge>
        </div>
      </div>

      {/* Abschnitt 1: Korrekturen */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-label">Korrekturen (Gesagt → Natürlicher)</h2>
          {status === 'ready' && debrief.corrections.length > 0 && (
            <Badge tone="accent">{debrief.corrections.length}</Badge>
          )}
        </div>

        {status === 'loading' && (
          <div className="flex items-center gap-2.5 py-3 text-sm text-label-2">
            <Loader2 size={18} className="animate-spin text-accent" aria-hidden />
            <span>Nachbesprechung wird erstellt …</span>
          </div>
        )}

        {status === 'empty' && (
          <p className="text-sm text-label-2">
            Du hast noch nichts gesagt – starte einfach einen neuen Versuch und sprich ein paar Sätze.
          </p>
        )}

        {status === 'no_key' && (
          <p className="text-sm text-label-2">
            Ohne hinterlegten Gemini-API-Key kann keine KI-Nachbesprechung erstellt werden.
          </p>
        )}

        {status === 'error' && (
          <div className="space-y-2.5">
            <p className="text-sm text-danger">{errorMsg || 'Die Nachbesprechung hat nicht geklappt.'}</p>
            <Button size="sm" variant="secondary" onClick={() => setRetryTick((n) => n + 1)}>
              <RotateCcw size={15} /> Erneut versuchen
            </Button>
          </div>
        )}

        {status === 'ready' && debrief.corrections.length === 0 && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-success/10 px-3.5 py-3 text-sm text-label">
            <Sparkles size={18} className="mt-0.5 shrink-0 text-success" aria-hidden />
            <span>Sehr gut gesprochen! Es gab keine größeren Fehler, die korrigiert werden müssten.</span>
          </div>
        )}

        {status === 'ready' && debrief.corrections.length > 0 && (
          <div className="space-y-3">
            {debrief.corrections.map((c, idx) => (
              <div key={`${c.said}-${idx}`} className="rounded-2xl border border-separator bg-surface-2 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-ko text-label-2 line-through" lang="ko">
                    {c.said}
                  </span>
                  <ArrowRight size={15} className="shrink-0 text-label-3" aria-hidden />
                  <span className="font-ko font-semibold text-label" lang="ko">
                    {c.better}
                  </span>
                  <IconButton
                    label="Natürlichere Version anhören"
                    variant="secondary"
                    className="ml-auto h-9 w-9 min-h-9 min-w-9"
                    onClick={() => speakSentence(c.better)}
                  >
                    <Volume2 size={16} />
                  </IconButton>
                </div>
                {c.note && <p className="text-xs text-label-2">{c.note}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Abschnitt 2: Neue Wörter */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-label">
              {useAiWords ? 'Neue Wörter aus dem Gespräch' : 'Schlüsselwörter aus diesem Szenario'}
            </h2>
            <p className="text-xs text-label-2">Mit einem Klick direkt in dein Wörterbuch &amp; FSRS übernehmen.</p>
          </div>
          {unsavedWords.length >= 2 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => addWords(unsavedWords.map((w) => makeSpeakingWordItem(w.ko, w.de)))}
            >
              <Plus size={15} /> Alle neuen Wörter ins Wörterbuch
            </Button>
          )}
        </div>

        <div className="divide-y divide-separator">
          {displayedWords.map((w) => {
            const known = knownSet.has(normalizeKorean(w.ko))
            return (
              <div key={w.ko} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1">
                <div className="flex min-w-0 items-center gap-2">
                  <IconButton
                    label={`${w.ko} vorlesen`}
                    variant="plain"
                    className="h-9 w-9 min-h-9 min-w-9"
                    onClick={() => speak(w.ko)}
                  >
                    <Volume2 size={16} />
                  </IconButton>
                  <div className="min-w-0">
                    <p className="font-ko truncate text-base font-semibold text-label" lang="ko">
                      {w.ko}
                    </p>
                    <p className="truncate text-xs text-label-2">{w.de}</p>
                  </div>
                </div>
                {known ? (
                  <Badge tone="success">
                    <Check size={13} /> Bereits im Wörterbuch
                  </Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => addWords([makeSpeakingWordItem(w.ko, w.de)])}
                  >
                    <Plus size={15} /> Ins Wörterbuch
                  </Button>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* Optional: Gesprächsverlauf zum Nachlesen */}
      {visibleTurns.length > 0 && (
        <Card>
          <details className="group">
            <summary className="cursor-pointer list-none text-sm font-semibold text-label flex items-center justify-between">
              <span>Gesprächsverlauf anzeigen ({visibleTurns.length})</span>
              <span className="text-xs font-normal text-label-2 group-open:hidden">Aufklappen</span>
              <span className="hidden text-xs font-normal text-label-2 group-open:inline">Zuklappen</span>
            </summary>
            <div className="mt-3 space-y-2 border-t border-separator pt-3">
              {visibleTurns.map((t) => (
                <div key={`${t.role}-${t.id}`} className="text-sm">
                  <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-label-3">
                    {t.role === 'user' ? 'Du' : 'Partner'}:
                  </span>
                  <span className="font-ko text-label" lang="ko">
                    {t.text}
                  </span>
                  {t.de && <span className="ml-2 text-xs text-label-2">({t.de})</span>}
                </div>
              ))}
            </div>
          </details>
        </Card>
      )}

      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" size="lg" className="flex-1" onClick={onAgain}>
          <PhoneCall size={18} /> Nochmal anrufen
        </Button>
        <Button variant="secondary" size="lg" className="flex-1" onClick={onBack}>
          Zurück zu Sprechen
        </Button>
      </div>
    </div>
  )
}
