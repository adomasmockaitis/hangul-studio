import { useState } from 'react'
import { CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, ShieldCheck, Volume2, WifiOff } from 'lucide-react'
import { useAccount } from '../../account'
import { GEMINI_VOICES, PROFILE_LABELS } from '../../lib/aiModels'
import { aiRouter, type CheckResult } from '../../lib/aiRouter'
import { previewGeminiVoice, previewSystemVoice } from '../../lib/speech'
import { useApp } from '../../store'
import { Badge, Button, Card, Toggle } from '../ui'

export function StepAiVoice() {
  const { settings, updateSettings } = useApp()
  const account = useAccount()

  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResults, setTestResults] = useState<CheckResult[] | null>(null)
  const [testError, setTestError] = useState('')
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null)

  const hasKey = settings.geminiApiKey.trim().length > 0
  const okModels = (testResults ?? []).filter((r) => r.ok)

  const runLiveTest = async () => {
    const trimmed = settings.geminiApiKey.trim()
    if (!trimmed) return
    aiRouter.setApiKey(trimmed)
    setTesting(true)
    setTestError('')
    setTestResults([])
    try {
      const res = await aiRouter.liveCheck(['fastVision', 'lightText', 'tts'], (item) => {
        setTestResults((prev) => [...(prev ?? []), item])
      })
      if (!res.some((r) => r.ok)) {
        setTestError('Kein Modell hat geantwortet. Bitte API-Key oder Verbindung prüfen.')
      }
    } catch (e) {
      setTestError(e instanceof Error ? e.message : 'Verbindungstest fehlgeschlagen.')
    } finally {
      setTesting(false)
    }
  }

  const handleVoicePick = async (choice: 'system' | (typeof GEMINI_VOICES)[number]) => {
    if (choice === 'system') {
      updateSettings({ voiceSource: 'system' })
      setPreviewingVoice('system')
      previewSystemVoice('ko', settings.systemVoiceKo)
      setTimeout(() => setPreviewingVoice((cur) => (cur === 'system' ? null : cur)), 1200)
      return
    }
    updateSettings({ voiceSource: 'gemini', geminiVoice: choice })
    setPreviewingVoice(choice)
    try {
      await previewGeminiVoice(choice)
    } finally {
      setPreviewingVoice((cur) => (cur === choice ? null : cur))
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-label">KI-Power & Stimme</h1>
        <p className="mt-1 text-sm text-label-2">
          Optional: Mit einem kostenlosen Gemini-API-Key laufen Handschrift-Feedback, KI-Geschichten, Aussprache-Coach und natürliche Stimmen.
        </p>
      </div>

      {/* API-Key-Karte */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="onboarding-api-key" className="flex items-center gap-2 text-sm font-semibold text-label">
            <KeyRound size={16} className="text-accent" /> Gemini-API-Key
          </label>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Key bei Google AI Studio holen <ExternalLink size={13} />
          </a>
        </div>

        <div className="relative flex items-center">
          <input
            id="onboarding-api-key"
            type={showKey ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder="AIza… (optional)"
            value={settings.geminiApiKey}
            onChange={(e) => {
              updateSettings({ geminiApiKey: e.target.value })
              setTestResults(null)
              setTestError('')
            }}
            className="input pr-12"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            aria-label={showKey ? 'Key verbergen' : 'Key anzeigen'}
            className="absolute right-1 grid h-10 w-10 place-items-center rounded-lg text-label-2 hover:bg-fill-3"
          >
            {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        <p className="flex items-start gap-2 text-xs text-label-2">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" />
          <span>
            Datenschutz: Der Key bleibt lokal in deinem Browser und wird ausschließlich per HTTP-Header direkt an Google gesendet.
          </span>
        </p>

        {/* Opt-in API-Key im Konto speichern – NUR wenn angemeldet */}
        {account.user && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/80 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-label">API-Key im Konto speichern</p>
              <p className="text-xs text-label-2">
                Optional: geschützt in deinem Nutzerdokument, damit Handy & Tablet ihn direkt haben.
              </p>
            </div>
            <Toggle
              checked={settings.syncApiKeyInAccount}
              disabled={account.accountKeyBusy}
              onChange={(on) => void account.setSyncApiKeyInAccount(on)}
              label="API-Key im Konto speichern"
            />
          </div>
        )}

        {/* Live-Verbindungstest */}
        {hasKey && (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary" size="sm" loading={testing} onClick={() => void runLiveTest()}>
                Verbindung testen
              </Button>
              {okModels.length > 0 && !testing && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                  <CheckCircle2 size={16} /> Verbindung aktiv ({okModels.length} Modelle erreichbar)
                </span>
              )}
            </div>

            {testError && <p className="text-xs text-danger">{testError}</p>}

            {okModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {okModels.slice(0, 6).map((r) => (
                  <Badge key={`${r.profile}-${r.model}`} tone="success">
                    {PROFILE_LABELS[r.profile].label}: {r.model} ({r.ms} ms)
                  </Badge>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Stimmenwahl mit Hörprobe */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-label">Stimme & Hörprobe</p>
          <span className="text-xs text-label-3">Antippen spielt „안녕하세요“</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {GEMINI_VOICES.map((voice) => {
            const active = settings.voiceSource === 'gemini' && settings.geminiVoice === voice
            return (
              <button
                key={voice}
                type="button"
                disabled={!hasKey}
                onClick={() => void handleVoicePick(voice)}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition disabled:opacity-45 ${
                  active ? 'border-accent bg-accent-soft text-accent font-semibold' : 'border-separator bg-surface-2 text-label hover:bg-fill-3'
                }`}
              >
                <span>{voice}</span>
                <Volume2 size={15} className={previewingVoice === voice ? 'animate-pulse' : ''} />
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => void handleVoicePick('system')}
            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              settings.voiceSource === 'system'
                ? 'border-accent bg-accent-soft text-accent font-semibold'
                : 'border-separator bg-surface-2 text-label hover:bg-fill-3'
            }`}
          >
            <span>Systemstimme</span>
            <Volume2 size={15} className={previewingVoice === 'system' ? 'animate-pulse' : ''} />
          </button>
        </div>
      </Card>

      {/* Hinweis bei Überspringen ohne Key */}
      {!hasKey && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-separator bg-surface-2/70 p-3.5 text-xs text-label-2">
          <WifiOff size={16} className="mt-0.5 shrink-0 text-label-3" />
          <div>
            <p className="font-semibold text-label">Ohne Key direkt nutzbar (offline):</p>
            <p className="mt-0.5">
              Wörterbuch & FSRS, Hangul-Werkstatt, 18 kuratierte Geschichten, Kontrast-Grammatik, 2-Set-Tastatur sowie Handschrift mit Input Tools & Selbst-Check.
              Ohne Key pausieren KI-Geschichten, Szenario-Calls, Aussprache-Coach und Gemini-Stimmen.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
