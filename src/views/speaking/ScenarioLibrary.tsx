import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, PhoneCall, Sparkles } from 'lucide-react'
import { Badge, Button, Card, IconButton, SegmentedControl } from '../../components/ui'
import { CURATED_SCENARIO_CATEGORIES, SCENARIOS, type PolitenessLevel, type Scenario, type ScenarioLevel } from '../../data/scenarios'
import { navigate } from '../../lib/route'
import { createCustomScenario } from '../../lib/speaking/session'
import { useApp } from '../../store'

type LevelFilter = 'all' | ScenarioLevel

const LEVEL_OPTIONS = [
  { value: 'all', label: 'Alle' },
  { value: 'A1.1', label: 'A1.1' },
  { value: 'A1.2', label: 'A1.2' },
  { value: 'A2', label: 'A2' },
] as const

function ScenarioRow({ scenario, calls, onOpen }: { scenario: Scenario; calls: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="ease-spring flex min-h-16 w-full items-center gap-3 rounded-2xl border border-separator bg-surface-2 px-4 py-3 text-left transition hover:bg-fill-2 active:scale-[0.99]"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        <PhoneCall size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-label">{scenario.title}</span>
        <span className="block truncate text-xs text-label-2">{scenario.aiRole}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {calls > 0 && <Badge tone="success">{calls}×</Badge>}
        <Badge tone="neutral">{scenario.level}</Badge>
        <ChevronRight size={16} className="text-label-3" />
      </span>
    </button>
  )
}

/** Kuratierte Szenario-Bibliothek nach Kategorien und Stufen + Einstieg ins freie Szenario. */
export function ScenarioLibrary() {
  const { speaking } = useApp()
  const [level, setLevel] = useState<LevelFilter>('all')

  const grouped = useMemo(
    () =>
      CURATED_SCENARIO_CATEGORIES.map((category) => ({
        category,
        items: SCENARIOS.filter((s) => s.category === category && (level === 'all' || s.level === level)),
      })).filter((g) => g.items.length > 0),
    [level],
  )

  return (
    <section className="space-y-4" aria-labelledby="scenario-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="scenario-title" className="text-xl font-bold tracking-tight text-label">Szenario-Calls</h2>
          <p className="text-sm text-label-2">Sprich frei mit einem KI-Gesprächspartner – wie in einem echten Anruf.</p>
        </div>
        <SegmentedControl<LevelFilter> value={level} onChange={setLevel} options={LEVEL_OPTIONS} label="Stufe" />
      </div>

      <button
        type="button"
        onClick={() => navigate('/sprechen/custom')}
        className="ease-spring flex min-h-16 w-full items-center gap-3 rounded-2xl border border-dashed border-accent/50 bg-accent-soft px-4 py-3 text-left transition active:scale-[0.99]"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white">
          <Sparkles size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-label">Freies Szenario</span>
          <span className="block text-xs text-label-2">Beschreibe in 1–2 Zeilen, worüber du sprechen möchtest.</span>
        </span>
        <ChevronRight size={16} className="text-label-3" />
      </button>

      {grouped.map((g) => (
        <div key={g.category} className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-label-3">{g.category}</h3>
          <div className="space-y-2">
            {g.items.map((s) => (
              <ScenarioRow key={s.id} scenario={s} calls={speaking.scenarios[s.id]?.count ?? 0} onOpen={() => navigate(`/sprechen/call/${encodeURIComponent(s.id)}`)} />
            ))}
          </div>
        </div>
      ))}
      {grouped.length === 0 && <p className="text-sm text-label-2">In dieser Stufe gibt es noch keine Szenarien.</p>}
    </section>
  )
}

const POLITENESS_OPTIONS = [
  { value: 'haeyo', label: '-아요/어요' },
  { value: 'hamnida', label: '-습니다/ㅂ니다' },
] as const

const MAX_DESCRIPTION = 160

/** „Freies Szenario“: Beschreibung auf Deutsch + Höflichkeitsstufe. */
export function CustomScenarioForm({ onBack }: { onBack: () => void }) {
  const [text, setText] = useState('')
  const [politeness, setPoliteness] = useState<PolitenessLevel>('haeyo')
  const valid = text.trim().length >= 3

  const start = () => {
    if (!valid) return
    const scenario = createCustomScenario(text.trim().slice(0, MAX_DESCRIPTION), politeness)
    navigate(`/sprechen/call/${encodeURIComponent(scenario.id)}`)
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-5">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück zu Sprechen" onClick={onBack}>
          <ArrowLeft size={20} />
        </IconButton>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-label">Freies Szenario</h1>
          <p className="text-sm text-label-2">Du bestimmst das Thema, die KI spielt mit.</p>
        </div>
      </div>
      <Card className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-label">Worüber möchtest du sprechen?</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_DESCRIPTION))}
            rows={3}
            placeholder="z. B. Über meinen Urlaub in Busan erzählen"
            className="w-full resize-none rounded-2xl border border-separator bg-surface px-3.5 py-3 text-base text-label placeholder:text-label-3 focus:border-accent focus:outline-none"
          />
          <span className="block text-right text-xs text-label-3">{text.length}/{MAX_DESCRIPTION}</span>
        </label>
        <div className="space-y-1.5">
          <span className="text-sm font-semibold text-label">Höflichkeitsstufe</span>
          <SegmentedControl<PolitenessLevel> value={politeness} onChange={setPoliteness} options={POLITENESS_OPTIONS} label="Höflichkeitsstufe" fullWidth />
          <p className="text-xs text-label-2">
            {politeness === 'haeyo' ? 'Freundlich-höflich wie im Alltag (Stufe A1.2).' : 'Formell und respektvoll, z. B. gegenüber Professoren (Stufe A2).'}
          </p>
        </div>
        <Button variant="primary" size="lg" fullWidth disabled={!valid} onClick={start}>
          <PhoneCall size={18} /> Szenario starten
        </Button>
      </Card>
    </div>
  )
}
