import { useMemo } from 'react'
import { ChevronRight, Mic, PhoneOff } from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui'
import { navigate, useRoute } from '../lib/route'
import { findScenario } from '../lib/speaking/session'
import { useApp } from '../store'
import { CallScreen } from './speaking/CallScreen'
import { PronunciationCoach } from './speaking/PronunciationCoach'
import { CustomScenarioForm, ScenarioLibrary } from './speaking/ScenarioLibrary'

function decodeSegment(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export function Speaking() {
  const { sub, rest } = useRoute()
  const { speaking, settings } = useApp()

  const clearCount = useMemo(
    () => Object.values(speaking.pronunciation).filter((p) => p.last === 'clear').length,
    [speaking.pronunciation],
  )

  if (sub === 'coach') {
    return <PronunciationCoach onBack={() => navigate('/sprechen')} />
  }

  if (sub === 'custom') {
    return <CustomScenarioForm onBack={() => navigate('/sprechen')} />
  }

  if (sub === 'call') {
    const scenarioId = decodeSegment(rest)
    const scenario = scenarioId ? findScenario(scenarioId) : null
    if (!scenario) {
      return (
        <div className="mx-auto w-full max-w-2xl">
          <Card>
            <EmptyState
              icon={<PhoneOff size={26} />}
              title="Szenario nicht gefunden"
              description="Dieses Gesprächsszenario existiert nicht oder ist abgelaufen."
              action={
                <Button variant="primary" onClick={() => navigate('/sprechen')}>
                  Zurück zu Sprechen
                </Button>
              }
            />
          </Card>
        </div>
      )
    }
    return <CallScreen key={scenario.id} scenario={scenario} onBack={() => navigate('/sprechen')} />
  }

  const hasKey = !!settings.geminiApiKey

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        title="Sprechen"
        subtitle="Aussprache-Coach und interaktive Szenario-Calls"
      />

      {!hasKey && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-label-2">
            Für Sprachauswertung und Szenario-Calls brauchst du einen Gemini-API-Key. Das Referenz-Audio im Aussprache-Coach kannst du auch ohne Key nutzen.
          </p>
          <Button size="sm" variant="secondary" onClick={() => navigate('/einstellungen/ki')}>
            Einstellungen öffnen
          </Button>
        </Card>
      )}

      {/* Bereich 1: Aussprache-Coach */}
      <section className="space-y-3" aria-labelledby="coach-hub-title">
        <div>
          <h2 id="coach-hub-title" className="text-xl font-bold tracking-tight text-label">
            Aussprache-Coach
          </h2>
          <p className="text-sm text-label-2">Gezielt vorlesen, vergleichen und direkte Rückmeldung bekommen.</p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/sprechen/coach')}
          className="ease-spring flex min-h-20 w-full items-center gap-3.5 rounded-2xl border border-separator bg-surface px-4 py-3.5 text-left shadow-sm transition hover:bg-fill-4 active:scale-[0.99]"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Mic size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-label">Aussprache trainieren</span>
            <span className="block text-xs text-label-2">
              Wörter &amp; Minimalpaare · Ausspracheregeln · Sätze aus deinem Wortschatz
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {clearCount > 0 && <Badge tone="success">{clearCount} klar</Badge>}
            <ChevronRight size={18} className="text-label-3" aria-hidden />
          </span>
        </button>
      </section>

      {/* Bereich 2: Szenario-Calls */}
      <ScenarioLibrary />
    </div>
  )
}
