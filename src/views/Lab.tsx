import { useRef, useState, useSyncExternalStore } from 'react'
import {
  Activity,
  ChevronLeft,
  Download,
  Keyboard,
  PenLine,
  Play,
  RotateCcw,
  ShieldAlert,
  Undo2,
  Volume2,
} from 'lucide-react'
import { HangulCanvas, type HangulCanvasHandle } from '../components/HangulCanvas'
import { HangulKeyboard, useDubeolsikInput } from '../components/HangulKeyboard'
import { Badge, Button, Card, List, ListRow, PageHeader, SegmentedControl } from '../components/ui'
import {
  AI_PROFILES,
  GEMINI_VOICES,
  MODEL_CHAINS,
  PROFILE_LABELS,
  type AiProfile,
  type GeminiVoice,
} from '../lib/aiModels'
import { aiRouter, type BreakerEntry, type CheckResult, type GeminiResponse } from '../lib/aiRouter'
import { decodeGeminiAudio, pcmToWav } from '../lib/audio/geminiAudio'
import { codeToJamo } from '../lib/dubeolsik'
import { checkHandwriting, type HandwritingCheckResult } from '../lib/handwritingCheck'
import { navigate } from '../lib/route'
import { speakSystem } from '../lib/speech'
import { useApp } from '../store'

type LabSection = 'models' | 'tts' | 'handwriting' | 'keyboard'

interface TtsModelTestResult {
  model: string
  ok: boolean
  ms: number
  mimeType?: string
  error?: string
}

interface LiveListResult {
  model: string
  available: boolean
  ms: number
  note?: string
}

const REST_PROFILES: AiProfile[] = ['fastVision', 'heavyReasoning', 'lightText', 'transcribe', 'tts']

function sanitizeForExport(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]')
}

function downloadJson(filename: string, payload: unknown) {
  const safeJson = sanitizeForExport(JSON.stringify(payload, null, 2))
  const blob = new Blob([safeJson], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function formatCooldown(until: number): string {
  if (!Number.isFinite(until)) return 'Ganze Sitzung'
  const sec = Math.max(0, Math.round((until - Date.now()) / 1000))
  const min = Math.floor(sec / 60)
  const rem = sec % 60
  return min > 0 ? `${min} Min ${rem} s` : `${rem} s`
}

async function playDecodedWav(mimeType: string, base64: string): Promise<void> {
  const pcm = decodeGeminiAudio(mimeType, base64)
  if (!pcm.samples.length) throw new Error('Leere Audiodaten')
  const wav = pcmToWav(pcm)
  const url = URL.createObjectURL(new Blob([wav.slice()], { type: 'audio/wav' }))
  await new Promise<void>((resolve) => {
    const audio = new Audio(url)
    const done = () => {
      URL.revokeObjectURL(url)
      resolve()
    }
    audio.onended = done
    audio.onerror = done
    void audio.play().catch(done)
  })
}

/**
 * Verstecktes Test- & Diagnose-Labor (#/labor):
 * KI-Modell-Verfügbarkeit je Kette, Router-Status & Circuit Breaker, TTS-Hörprobe je Modell,
 * Handschrift-Test-Canvas, 2-Set-Tastatur-Test und JSON-Diagnose-Export (ohne API-Key).
 */
export function Lab() {
  const { settings, updateSettings } = useApp()
  const routerStatus = useSyncExternalStore(aiRouter.subscribe, aiRouter.getStatus, aiRouter.getStatus)
  const hasKey = aiRouter.hasKey()

  const [section, setSection] = useState<LabSection>('models')
  const [breakerTick, setBreakerTick] = useState(0)

  // 1. Modell-Verfügbarkeitstest
  const [checkingModels, setCheckingModels] = useState(false)
  const [modelResults, setModelResults] = useState<CheckResult[]>([])
  const [liveResults, setLiveResults] = useState<LiveListResult[]>([])
  const [modelError, setModelError] = useState('')

  // 2. TTS-Hörprobe je Modell
  const [ttsVoice, setTtsVoice] = useState<GeminiVoice>(
    (GEMINI_VOICES as readonly string[]).includes(settings.geminiVoice)
      ? (settings.geminiVoice as GeminiVoice)
      : 'Kore',
  )
  const [ttsText, setTtsText] = useState('안녕하세요')
  const [ttsBusyModel, setTtsBusyModel] = useState<string | null>(null)
  const [ttsResults, setTtsResults] = useState<Record<string, TtsModelTestResult>>({})

  // 3. Handschrift-Test-Canvas
  const canvasRef = useRef<HangulCanvasHandle>(null)
  const [handTarget, setHandTarget] = useState('안녕')
  const [strokeCount, setStrokeCount] = useState(0)
  const [handBusy, setHandBusy] = useState(false)
  const [handStatus, setHandStatus] = useState('')
  const [handResult, setHandResult] = useState<HandwritingCheckResult | null>(null)

  // 4. Tastatur-Test
  const [kbText, setKbText] = useState('')
  const [lastKeyEvent, setLastKeyEvent] = useState<{ code: string; shift: boolean; jamo: string | null } | null>(null)

  const dubeolsik = useDubeolsikInput({
    value: kbText,
    onChange: setKbText,
  })

  // Breaker-Status (aktualisiert bei breakerTick & routerStatus)
  void breakerTick
  const breakerEntries: [string, BreakerEntry][] = Object.entries(aiRouter.breakerState())

  const runModelCheck = async () => {
    if (!hasKey) return
    setCheckingModels(true)
    setModelError('')
    setModelResults([])
    setLiveResults([])
    try {
      await aiRouter.liveCheck(REST_PROFILES, (res) => {
        setModelResults((prev) => [...prev, res])
      })
      const t0 = performance.now()
      try {
        const listed = await aiRouter.listModels()
        const ms = Math.round(performance.now() - t0)
        const byId = new Map(listed.map((m) => [m.id, m.methods]))
        setLiveResults(
          MODEL_CHAINS.liveAudio.map((spec) => {
            const methods = byId.get(spec.id)
            const bidi = Boolean(methods?.includes('bidiGenerateContent'))
            return {
              model: spec.id,
              available: bidi,
              ms,
              note: bidi ? 'bidiGenerateContent verfügbar' : 'Nicht in models.list / kein bidiGenerateContent',
            }
          }),
        )
      } catch (e) {
        setModelError(e instanceof Error ? e.message : 'models.list fehlgeschlagen')
      }
    } catch (e) {
      setModelError(e instanceof Error ? e.message : 'Modell-Check fehlgeschlagen')
    } finally {
      setCheckingModels(false)
      setBreakerTick((n) => n + 1)
    }
  }

  const handleResetBreaker = () => {
    aiRouter.resetBreaker()
    setBreakerTick((n) => n + 1)
  }

  const runTtsModel = async (modelId: string) => {
    if (!hasKey || !ttsText.trim()) return
    setTtsBusyModel(modelId)
    const t0 = performance.now()
    try {
      const data = (await aiRouter.callModel(
        modelId,
        'generateContent',
        {
          contents: [{ parts: [{ text: ttsText.trim() }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: ttsVoice } } },
          },
        },
        20_000,
      )) as GeminiResponse
      const ms = Math.round(performance.now() - t0)
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
      if (!part?.inlineData) {
        throw new Error('Keine Audiodaten in der Antwort')
      }
      setTtsResults((prev) => ({
        ...prev,
        [modelId]: { model: modelId, ok: true, ms, mimeType: part.inlineData!.mimeType },
      }))
      await playDecodedWav(part.inlineData.mimeType, part.inlineData.data)
    } catch (e) {
      const ms = Math.round(performance.now() - t0)
      setTtsResults((prev) => ({
        ...prev,
        [modelId]: {
          model: modelId,
          ok: false,
          ms,
          error: e instanceof Error ? e.message : 'TTS fehlgeschlagen',
        },
      }))
    } finally {
      setTtsBusyModel(null)
    }
  }

  const runHandwritingCheck = async () => {
    const strokes = canvasRef.current?.getStrokes() ?? []
    if (!strokes.length) return
    setHandBusy(true)
    setHandStatus('')
    try {
      const res = await checkHandwriting({
        expected: handTarget.trim() || '안녕',
        strokes,
        pngBase64: () => canvasRef.current?.exportPng() ?? '',
        checkOrder: settings.checkOrder,
        geminiTimeoutSec: settings.geminiTimeoutSec,
        writingTips: settings.writingTips,
        tipThreshold: settings.tipThreshold,
        onStatus: setHandStatus,
      })
      setHandResult(res)
    } finally {
      setHandBusy(false)
      setHandStatus('')
      setBreakerTick((n) => n + 1)
    }
  }

  const exportDiagnostics = () => {
    const lastSuccessByProfile = Object.fromEntries(
      AI_PROFILES.map((p) => [p, aiRouter.lastSuccess(p)]),
    )
    const diagnosticPayload = {
      app: 'hangul-studio-v2',
      kind: 'lab-diagnostics',
      exportedAt: new Date().toISOString(),
      hasApiKey: hasKey,
      environment: {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        language: typeof navigator !== 'undefined' ? navigator.language : 'unknown',
        maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
        viewport:
          typeof window !== 'undefined'
            ? { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio }
            : null,
      },
      settingsSummary: {
        theme: settings.theme,
        keyboardLayout: settings.keyboardLayout,
        handedness: settings.handedness,
        penOnlyMode: settings.penOnlyMode,
        voiceSource: settings.voiceSource,
        geminiVoice: settings.geminiVoice,
        checkOrder: settings.checkOrder,
      },
      router: {
        status: routerStatus,
        lastSuccessByProfile,
        circuitBreaker: Object.fromEntries(
          breakerEntries.map(([model, entry]) => [
            model,
            {
              reason: entry.reason,
              remainingMs: Number.isFinite(entry.until) ? Math.max(0, entry.until - Date.now()) : 'session',
            },
          ]),
        ),
      },
      modelAvailability: {
        rest: modelResults,
        liveAudio: liveResults,
      },
      ttsTests: Object.values(ttsResults),
      handwritingTest: handResult,
    }

    const day = new Date().toISOString().slice(0, 10)
    downloadJson(`hangul-studio-diagnose-${day}.json`, diagnosticPayload)
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/einstellungen')}
          className="-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-sm font-medium text-accent transition hover:bg-fill-4"
        >
          <ChevronLeft size={20} /> Einstellungen
        </button>
        <Button variant="secondary" size="sm" onClick={exportDiagnostics}>
          <Download size={15} /> Diagnose als JSON
        </Button>
      </div>

      <PageHeader
        title="Test- & Modell-Labor"
        subtitle="Versteckte Diagnose-Ansicht (#/labor) – alle Tests laufen lokal in diesem Browser."
      />

      {/* Router-Status & Circuit Breaker (immer sichtbar) */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity size={18} className="text-accent" />
            <h2 className="text-sm font-semibold text-label">Router-Status & Circuit Breaker</h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              tone={
                routerStatus.state === 'ready'
                  ? 'success'
                  : routerStatus.state === 'offline'
                    ? 'danger'
                    : routerStatus.state === 'connecting'
                      ? 'accent'
                      : 'neutral'
              }
            >
              {routerStatus.state}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              disabled={breakerEntries.length === 0}
              onClick={handleResetBreaker}
            >
              <RotateCcw size={14} /> Breaker zurücksetzen
            </Button>
          </div>
        </div>

        <div className="grid gap-1.5 text-xs text-label-2 sm:grid-cols-2">
          <p>
            API-Key: <strong className="text-label">{hasKey ? 'Hinterlegt' : 'Nicht gesetzt'}</strong>
          </p>
          <p>
            Letzter Aufruf:{' '}
            <strong className="text-label">
              {routerStatus.model
                ? `${routerStatus.model}${routerStatus.ms !== undefined ? ` (${routerStatus.ms} ms)` : ''}`
                : routerStatus.note || 'Noch keiner'}
            </strong>
          </p>
        </div>

        {breakerEntries.length > 0 ? (
          <div className="space-y-1.5 rounded-xl border border-warning/30 bg-warning/10 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
              <ShieldAlert size={14} /> Gesperrte Modelle ({breakerEntries.length})
            </p>
            {breakerEntries.map(([model, entry]) => (
              <div key={model} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono text-label">{model}</span>
                <span className="shrink-0 tabular-nums text-label-2">
                  {entry.reason} · {formatCooldown(entry.until)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-label-3">Circuit Breaker: Keine Modelle gesperrt.</p>
        )}
      </Card>

      {/* Bereichs-Auswahl */}
      <SegmentedControl<LabSection>
        label="Labor-Bereich"
        fullWidth
        value={section}
        onChange={setSection}
        options={[
          { value: 'models', label: 'Modelle' },
          { value: 'tts', label: <><Volume2 size={14} /> TTS</> },
          { value: 'handwriting', label: <><PenLine size={14} /> Schrift</> },
          { value: 'keyboard', label: <><Keyboard size={14} /> Tastatur</> },
        ]}
      />

      {/* 1. KI-Modell-Verfügbarkeitstest */}
      {section === 'models' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="primary" loading={checkingModels} disabled={!hasKey} onClick={() => void runModelCheck()}>
              <Play size={15} fill="currentColor" /> Alle Modellketten testen
            </Button>
            {!hasKey && (
              <span className="text-xs text-label-2">
                Bitte zuerst unter Einstellungen → KI & Modelle einen Gemini-API-Key eintragen.
              </span>
            )}
          </div>

          {modelError && <p className="text-xs text-danger">{modelError}</p>}

          {REST_PROFILES.map((profile) => {
            const chain = MODEL_CHAINS[profile]
            const lastOk = aiRouter.lastSuccess(profile)
            return (
              <List
                key={profile}
                title={`${PROFILE_LABELS[profile].label} (${profile})${lastOk ? ` · zuletzt OK: ${lastOk}` : ''}`}
              >
                {chain.map((spec) => {
                  const res = modelResults.find((r) => r.profile === profile && r.model === spec.id)
                  const open = aiRouter.isOpen(spec.id)
                  return (
                    <ListRow
                      key={`${profile}-${spec.id}`}
                      title={<span className="font-mono text-sm">{spec.id}</span>}
                      subtitle={spec.note}
                      right={
                        res ? (
                          <Badge tone={res.ok ? 'success' : 'danger'}>
                            {res.ok ? `OK · ${res.ms} ms` : `${res.status ?? res.reason ?? 'Fehler'} · ${res.ms} ms`}
                          </Badge>
                        ) : open ? (
                          <Badge tone="warning">Breaker offen</Badge>
                        ) : (
                          <span className="text-xs text-label-3">–</span>
                        )
                      }
                    />
                  )
                })}
              </List>
            )
          })}

          <List title={`${PROFILE_LABELS.liveAudio.label} (liveAudio · WebSocket)`}>
            {MODEL_CHAINS.liveAudio.map((spec) => {
              const res = liveResults.find((r) => r.model === spec.id)
              return (
                <ListRow
                  key={spec.id}
                  title={<span className="font-mono text-sm">{spec.id}</span>}
                  subtitle={res?.note ?? spec.note}
                  right={
                    res ? (
                      <Badge tone={res.available ? 'success' : 'warning'}>
                        {res.available ? `Gelistet · ${res.ms} ms` : 'Nicht gelistet'}
                      </Badge>
                    ) : (
                      <span className="text-xs text-label-3">–</span>
                    )
                  }
                />
              )
            })}
          </List>
        </div>
      )}

      {/* 2. TTS-Hörprobe je Modell */}
      {section === 'tts' && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="lab-tts-text" className="text-xs font-medium text-label-2">
                  Testtext
                </label>
                <input
                  id="lab-tts-text"
                  type="text"
                  lang="ko"
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  className="input font-ko"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="lab-tts-voice" className="text-xs font-medium text-label-2">
                  Stimme
                </label>
                <select
                  id="lab-tts-voice"
                  value={ttsVoice}
                  onChange={(e) => setTtsVoice(e.target.value as GeminiVoice)}
                  className="input"
                >
                  {GEMINI_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => speakSystem(ttsText.trim() || '안녕하세요', /[가-힣]/.test(ttsText) ? 'ko' : 'de')}
              >
                <Volume2 size={15} /> Systemstimme anhören
              </Button>
            </div>
          </Card>

          <List title="TTS-Modelle (Hörprobe je Modell)">
            {MODEL_CHAINS.tts.map((spec) => {
              const res = ttsResults[spec.id]
              return (
                <ListRow
                  key={spec.id}
                  title={<span className="font-mono text-sm">{spec.id}</span>}
                  subtitle={
                    res
                      ? res.ok
                        ? `${res.ms} ms · ${res.mimeType ?? 'audio'}`
                        : `${res.ms} ms · ${res.error}`
                      : spec.note
                  }
                  right={
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!hasKey || ttsBusyModel !== null}
                      loading={ttsBusyModel === spec.id}
                      onClick={() => void runTtsModel(spec.id)}
                    >
                      <Play size={14} fill="currentColor" /> Testen
                    </Button>
                  }
                />
              )
            })}
          </List>
        </div>
      )}

      {/* 3. Handschrift-Test-Canvas */}
      {section === 'handwriting' && (
        <Card className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="lab-hand-target" className="text-xs font-semibold text-label-2">
              Zielwort
            </label>
            <input
              id="lab-hand-target"
              type="text"
              lang="ko"
              value={handTarget}
              onChange={(e) => setHandTarget(e.target.value)}
              className="input font-ko !w-40"
            />
            <span className="text-xs text-label-3">Striche: {strokeCount}</span>
          </div>

          <div className="h-56 w-full">
            <HangulCanvas
              ref={canvasRef}
              background={settings.canvasBackground}
              templateText={handTarget}
              showTemplate
              strokeWidth={settings.strokeWidth}
              handedness={settings.handedness}
              defaultPenOnly={settings.penOnlyMode}
              onStrokeCountChange={setStrokeCount}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" disabled={strokeCount === 0} onClick={() => canvasRef.current?.undo()}>
              <Undo2 size={15} /> Rückgängig
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={strokeCount === 0}
              onClick={() => {
                canvasRef.current?.clear()
                setHandResult(null)
              }}
            >
              <RotateCcw size={15} /> Leeren
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={handBusy}
              disabled={strokeCount === 0}
              onClick={() => void runHandwritingCheck()}
            >
              Handschrift prüfen
            </Button>
            {handStatus && <span className="text-xs text-label-2">{handStatus}</span>}
          </div>

          {handResult && (
            <div className="space-y-1.5 rounded-xl border border-separator bg-surface-2 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={handResult.ok ? 'success' : 'warning'}>
                  {handResult.ok ? 'Treffer' : 'Abweichung / Manuell'}
                </Badge>
                <Badge tone="neutral">Methode: {handResult.method}</Badge>
                {handResult.model && <Badge tone="accent">{handResult.model}</Badge>}
                {handResult.ms !== undefined && <span className="tabular-nums text-label-2">{handResult.ms} ms</span>}
              </div>
              <p>
                Gelesen: <strong className="font-ko text-base text-label" lang="ko">{handResult.read || '(leer)'}</strong>
              </p>
              {handResult.candidates && handResult.candidates.length > 0 && (
                <p className="text-label-2">
                  Kandidaten: <span className="font-ko" lang="ko">{handResult.candidates.join(' · ')}</span>
                </p>
              )}
              {handResult.quality !== undefined && (
                <p className="text-label-2">Schriftqualität: {handResult.quality}/5</p>
              )}
              {handResult.tip && <p className="text-label-2">Tipp: {handResult.tip}</p>}
              {handResult.note && <p className="text-label-3">Hinweis: {handResult.note}</p>}
            </div>
          )}
        </Card>
      )}

      {/* 4. Tastatur-Test */}
      {section === 'keyboard' && (
        <div className="space-y-3.5">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-label">2-Set-Tastatur-Test</p>
              <Button variant="secondary" size="sm" disabled={!kbText} onClick={() => setKbText('')}>
                Leeren
              </Button>
            </div>
            <input
              type="text"
              lang="ko"
              value={kbText}
              onChange={(e) => setKbText(e.target.value)}
              onKeyDown={(e) => {
                setLastKeyEvent({
                  code: e.code,
                  shift: e.shiftKey,
                  jamo: codeToJamo(e.code, e.shiftKey),
                })
                dubeolsik.onKeyDown(e)
              }}
              onBlur={dubeolsik.onBlur}
              placeholder="Tippe mit deiner physischen Tastatur oder den Tasten unten …"
              className="input font-ko text-lg"
            />
            <div className="flex flex-wrap gap-3 text-xs text-label-2">
              <span>
                Komposition:{' '}
                <strong className="font-ko text-label" lang="ko">
                  {dubeolsik.composing || '–'}
                </strong>
              </span>
              {lastKeyEvent && (
                <span>
                  Letzte Taste: <strong className="font-mono text-label">{lastKeyEvent.code}</strong>
                  {lastKeyEvent.shift ? ' + Shift' : ''} →{' '}
                  <strong className="font-ko text-label" lang="ko">
                    {lastKeyEvent.jamo ?? '–'}
                  </strong>
                </span>
              )}
            </div>
          </Card>

          <HangulKeyboard
            layout={settings.keyboardLayout}
            onLayoutChange={(keyboardLayout) => updateSettings({ keyboardLayout })}
            onInputJamo={dubeolsik.inputJamo}
            onBackspace={dubeolsik.backspace}
            onSpace={dubeolsik.space}
          />
        </div>
      )}
    </div>
  )
}
